import type { Locator, Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { GRAPHEMES } from '../../../packages/content/src/graphemes';
import { spell } from '../../../packages/core/src/curriculum/spell';

const RIGHT = '.shell__feedback--right';
const AGAIN = '.shell__feedback--again';

export const log: string[] = [];
export const gamesSeen = new Set<string>();
export const hearClicked = new Set<string>();
export const note = (line: string): void => { log.push(line); console.log(`[note] ${line}`); };

// Playwright's loader cannot import JSON modules, so the worlds are read from disk.
interface RawWord { readonly text: string; readonly syllables?: readonly string[] }
const WORLD_DIR = 'packages/content/src/worlds';
const wordsByText = new Map<string, RawWord>(readdirSync(WORLD_DIR).filter((f) => f.endsWith('.json')).flatMap((f) =>
  (JSON.parse(readFileSync(`${WORLD_DIR}/${f}`, 'utf8')) as { units: { words: RawWord[] }[] }).units.flatMap((u) => u.words)).map((w) => [w.text, w]));

/** Click candidates in order until praise shows (wrong picks are gentle and allowed). Returns once the round advanced. */
async function tryUntilRight(page: Page, candidates: () => Promise<Locator[]>): Promise<void> {
  const list = await candidates();
  for (const c of list) {
    await c.click();
    await page.locator(`${RIGHT}, ${AGAIN}`).first().waitFor({ state: 'attached', timeout: 5000 });
    if (await page.locator(RIGHT).count() > 0) { await page.locator(RIGHT).waitFor({ state: 'detached' }); return; }
  }
  throw new Error('no candidate was accepted');
}

const enabled = async (loc: Locator): Promise<Locator[]> => (await loc.all());

async function playOptions(page: Page): Promise<void> {
  await page.locator('.options__item').first().waitFor();
  await tryUntilRight(page, () => enabled(page.locator('.options__item')));
}

async function playSlide(page: Page): Promise<void> {
  for (const t of await page.locator('.tile').all()) await t.click();
  await page.getByRole('button', { name: /slide the sounds together/i }).click();
  await playOptions(page);
}

async function playBuild(page: Page): Promise<void> {
  const label = (await page.locator('.word-card').getAttribute('aria-label')) ?? '';
  const word = label.replace('Hear the word ', '');
  const tiles = page.locator('.tiles .tile');
  const shown = await tiles.evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()));
  const ids = shown.map((s) => [...GRAPHEMES.values()].find((g) => g.display.replace('_', ' ') === s)?.id ?? s);
  const n = await page.locator('.slot').count();
  const order = findOrder(ids, n, word);
  if (!order) throw new Error(`no spelling found for ${word}`);
  for (const i of order) await tiles.nth(i).click();
  await page.locator(RIGHT).waitFor();
  await page.locator(RIGHT).waitFor({ state: 'detached' });
}

function findOrder(ids: string[], n: number, word: string, used: number[] = []): number[] | null {
  if (used.length === n) {
    try { return spell(used.map((i) => ids[i] as string), GRAPHEMES) === word ? used : null; } catch { return null; }
  }
  for (let i = 0; i < ids.length; i++) {
    if (used.includes(i)) continue;
    const r = findOrder(ids, n, word, [...used, i]);
    if (r) return r;
  }
  return null;
}

async function playChop(page: Page): Promise<void> {
  const text = (await page.locator('.chop > span').allTextContents()).join('');
  const syl = wordsByText.get(text)?.syllables ?? [];
  let at = 0;
  for (const s of syl.slice(0, -1)) { at += s.length; await page.getByRole('button', { name: new RegExp(`^Chop between ${text[at - 1]} and ${text[at]}$`) }).first().click(); }
  await page.getByRole('button', { name: /chop it/i }).click();
  await page.locator(RIGHT).waitFor();
  await page.locator(RIGHT).waitFor({ state: 'detached' });
}

async function playStones(page: Page): Promise<void> {
  // The right hop count is the number of sounds in the word; try 1, 2, 3 ... hops (a wrong answer resets the hops).
  const stones = await page.locator('.stone').count();
  for (let k = 1; k <= stones; k++) {
    for (let i = 0; i < k; i++) await page.getByRole('button', { name: /^hop$/i }).click();
    await page.getByRole('button', { name: /that is all the sounds/i }).click();
    // Right: praise shows. Wrong: the hops reset to 0.
    await page.locator(`${RIGHT}, ol.stones[aria-label="0 hops"]`).first().waitFor({ state: 'attached', timeout: 15000 });
    if (await page.locator(RIGHT).count() > 0) { await page.locator(RIGHT).waitFor({ state: 'detached' }); return; }
  }
  throw new Error('stepping stones: no hop count accepted');
}

type Solver = [name: string, probe: string, run: (p: Page) => Promise<void>];
const SOLVERS: Solver[] = [
  ['sound-slide', 'button:has-text("Slide the sounds together")', playSlide],
  ['syllable-chop', '.chop__gap', playChop],
  ['build-a-word', '.slots', playBuild],
  ['stepping-stones', '.stones', playStones],
  ['sorting-baskets', '.basket', (p) => tryUntilRight(p, () => enabled(p.locator('.basket')))],
  ['sentence-train', '.train', (p) => tryUntilRight(p, () => enabled(p.locator('.row .tile')))],
  ['word-fishing', '.fish', (p) => tryUntilRight(p, () => enabled(p.locator('.row .tile')))],
  ['rhyme-pond', '.pad', (p) => tryUntilRight(p, () => enabled(p.locator('.pad .tile')))],
  ['magic-wand', 'button:has-text("This is the word")', playWandPair],
  ['options', '.options__item', playOptions],
];

async function playWandPair(page: Page): Promise<void> {
  const toggle = page.locator('button.tile');
  const submit = page.getByRole('button', { name: /this is the word/i });
  await submit.click();
  await page.locator(`${RIGHT}, ${AGAIN}`).first().waitFor();
  if (await page.locator(RIGHT).count() > 0) { await page.locator(RIGHT).waitFor({ state: 'detached' }); return; }
  await toggle.click();
  await submit.click();
  await page.locator(RIGHT).waitFor();
  await page.locator(RIGHT).waitFor({ state: 'detached' });
}

/** Plays one whole lesson (meet card, two games, check) and returns when the reward screen shows. */
export async function playLesson(page: Page): Promise<void> {
  const finished = page.getByRole('heading', { name: /you finished/i });
  for (let guard = 0; guard < 80; guard++) {
    if (await finished.isVisible()) return;
    const ready = page.getByRole('button', { name: /i am ready to play/i });
    if (await ready.isVisible()) { await exerciseMeet(page); await ready.click(); continue; }
    let acted = false;
    for (const [name, probe, run] of SOLVERS) {
      if (await page.locator(probe).first().isVisible()) {
        gamesSeen.add(name);
        await pressHearButtons(page, name);
        await run(page);
        acted = true;
        break;
      }
    }
    if (!acted) await page.waitForTimeout(150);
  }
  throw new Error('lesson did not finish');
}

async function exerciseMeet(page: Page): Promise<void> {
  for (const b of await page.locator('.meet__grapheme').all()) await b.click();
  for (const b of await page.locator('.meet__example').all()) await b.click();
}

/** Clicks every enabled "Hear ..." and "Read it to me" control on a screen once per game kind (plays audio, must not error). */
async function pressHearButtons(page: Page, game: string): Promise<void> {
  const controls = page.locator('.shell__help, .big-listen, .word-card, .pad__hear').filter({ hasNot: page.locator('[disabled]') });
  for (const c of await controls.all()) {
    if (!(await c.isEnabled())) continue;
    const label = ((await c.getAttribute('aria-label')) ?? (await c.textContent()) ?? '').trim();
    if (/^(slide the sounds|chop it|this is the word|that is all|keep it|let it swim)/i.test(label)) continue;
    await c.click();
    hearClicked.add(`${game}: ${label.replace(/\s+/g, ' ').replace(/^(Hear the word|Hear) .+$/i, '$1 <word>').slice(0, 40)}`);
  }
}
