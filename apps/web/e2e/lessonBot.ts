import type { Locator, Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { GRAPHEMES } from '../../../packages/content/src/graphemes';
import { graphemeName } from '../../../packages/core/src/curriculum/display';
import { spell } from '../../../packages/core/src/curriculum/spell';
import { solveHunt } from './helpers';

const RIGHT = '.shell__feedback--right';
const AGAIN = '.shell__feedback--again';
/** Second miss: the answer is shown and said, then the round moves on by itself. */
const REVEAL = '.shell__feedback--reveal';
const DONE = `${RIGHT}, ${REVEAL}`;

export const log: string[] = [];
export const gamesSeen = new Set<string>();
export const hearClicked = new Set<string>();
export const note = (line: string): void => { log.push(line); console.log(`[note] ${line}`); };

// Playwright's loader cannot import JSON modules, so the worlds are read from disk.
interface RawWord { readonly text: string; readonly syllables?: readonly string[] }
const WORLD_DIR = 'packages/content/src/worlds';
const wordsByText = new Map<string, RawWord>(readdirSync(WORLD_DIR).filter((f) => f.endsWith('.json')).flatMap((f) =>
  (JSON.parse(readFileSync(`${WORLD_DIR}/${f}`, 'utf8')) as { units: { words: RawWord[] }[] }).units.flatMap((u) => u.words)).map((w) => [w.text, w]));

/** Click enabled candidates in order until the round ends: praise, or the answer shown after a second miss. */
interface Clickable { click(): Promise<unknown> }

async function tryUntilRight(page: Page, candidates: () => Promise<readonly Clickable[]>): Promise<void> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const list = await candidates();
    const next = list[0];
    if (!next) break;
    await next.click();
    await page.locator(`${RIGHT}, ${AGAIN}, ${REVEAL}`).first().waitFor({ state: 'attached', timeout: 5000 });
    if (await page.locator(DONE).count() > 0) { await page.locator(DONE).waitFor({ state: 'detached', timeout: 15000 }); return; }
  }
  throw new Error('no candidate was accepted');
}

const enabled = async (loc: Locator): Promise<Locator[]> => {
  const out: Locator[] = [];
  for (const l of await loc.all()) if (await l.isEnabled()) out.push(l);
  return out;
};

/** Spoken (Basic, audio-first) choices: a tap says the word and selects the shape, Check confirms it. */
async function playSpoken(page: Page): Promise<void> {
  const check = page.locator('.spoken__check');
  await tryUntilRight(page, async () => (await enabled(page.locator('.spoken [role="radio"]'))).map((shape) => ({
    click: async () => { await shape.click(); await check.click(); },
  })));
}

async function playOptions(page: Page): Promise<void> {
  await page.locator('.options__item').first().waitFor();
  await tryUntilRight(page, () => enabled(page.locator('.options__item')));
}

/** Sound Slide: join the sounds one by one (only the next one is enabled), then the tiles go and options appear. */
async function playSlide(page: Page): Promise<void> {
  const next = page.locator('.slide button.tile:enabled');
  while (await next.count() > 0) await next.first().click();
  await playOptions(page);
}

async function playBuild(page: Page): Promise<void> {
  const label = (await page.locator('.word-card').getAttribute('aria-label')) ?? '';
  const word = label.replace('Hear the word ', '');
  const tiles = page.locator('.tiles .tile');
  // Tiles are named "Add a, consonant, e" (a split digraph is drawn, so its text is not the display).
  const named = await tiles.evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') ?? '').replace(/^Add /, '')));
  const ids = named.map((s) => [...GRAPHEMES.values()].find((g) => graphemeName(g.display) === s)?.id ?? s);
  // A split digraph (a_e) takes two boxes (its vowel and its e), so count graphemes, not boxes.
  const n = (await page.locator('.slot').count()) - (await page.locator('.slots .letter-row__arc').count());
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
  // The right hop count is the number of sounds; try 2, then 3 hops. A second miss shows the answer and moves on.
  for (const k of [2, 3]) {
    for (let i = 0; i < k; i++) await page.getByRole('button', { name: /^hop$/i }).click();
    await page.getByRole('button', { name: /that is all the sounds/i }).click();
    await page.locator(`${DONE}, ol.stones[aria-label="0 hops"]`).first().waitFor({ state: 'attached', timeout: 15000 });
    if (await page.locator(DONE).count() > 0) { await page.locator(DONE).waitFor({ state: 'detached', timeout: 15000 }); return; }
  }
  throw new Error('stepping stones: no hop count accepted');
}

type Solver = [name: string, probe: string, run: (p: Page) => Promise<void>];
const SOLVERS: Solver[] = [
  ['spoken', '.spoken', playSpoken],
  ['meaning', '.meaning', (p) => tryUntilRight(p, () => enabled(p.locator('.meaning .meaning__phrase')))],
  ['sound-slide', '.slide, button:has-text("Hear the sounds again")', playSlide],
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

/** Plays one whole lesson (meet card, two games, meaning step in prefix/suffix units, check) until the reward screen shows. */
export async function playLesson(page: Page, opts: { readonly stopAt?: string } = {}): Promise<void> {
  const finished = page.getByRole('heading', { name: /you finished/i });
  for (let guard = 0; guard < 80; guard++) {
    if (await finished.isVisible()) return;
    // stopAt: hand control back to the test as soon as this screen shows (e.g. '.meaning').
    if (opts.stopAt && await page.locator(opts.stopAt).first().isVisible()) return;
    // Speed sounds (not scored, ~40 s of timed pauses): the bot skips it.
    const skip = page.locator('.speed').getByRole('button', { name: 'Skip' });
    if (await skip.isVisible()) { await skip.click(); continue; }
    // Meet card: crowded units show one sound at a time ("Next sound"), the last one has the continue button.
    const ready = page.getByRole('button', { name: /i am ready to play|next sound/i });
    if (await ready.isVisible()) { await exerciseMeet(page); await ready.click(); continue; }
    if (await page.locator('.hunt__choices').isVisible()) { await solveHunt(page); continue; }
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
    // Basic controls start with an icon (ear, footprints); match on the words after it.
    const label = ((await c.getAttribute('aria-label')) ?? (await c.textContent()) ?? '').replace(/^[^A-Za-z]+/, '').trim();
    if (/^(slide the sounds|chop it|this is the word|that is all|keep it|let it swim)/i.test(label)) continue;
    await c.click();
    hearClicked.add(`${game}: ${label.replace(/\s+/g, ' ').replace(/^(Hear the word|Hear) .+$/i, '$1 <word>').slice(0, 40)}`);
  }
}
