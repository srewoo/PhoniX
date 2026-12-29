import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';

const RIGHT = '.shell__feedback--right';
const AGAIN = '.shell__feedback--again';
const REVEAL = '.shell__feedback--reveal';

/**
 * Wrong answers are allowed: the first miss re-offers the round (the missed option is disabled), the second shows the
 * answer and moves on. Resolves only once the round has advanced, so the next call sees fresh options.
 */
export async function answerUntilRight(page: Page, optionSelector = '.options__item'): Promise<void> {
  const options = page.locator(`${optionSelector}:enabled`);
  await options.first().waitFor();
  for (let i = 0; i < 3; i++) {
    await options.first().click();
    await page.locator(`${RIGHT}, ${AGAIN}, ${REVEAL}`).waitFor({ state: 'attached' });
    if (await page.locator(`${RIGHT}, ${REVEAL}`).count() > 0) {
      await page.locator(`${RIGHT}, ${REVEAL}`).waitFor({ state: 'detached', timeout: 15_000 });
      return;
    }
  }
  throw new Error('No option produced a right answer');
}

/**
 * Creates the explorer. A new Basic explorer starts in Listening Land with World 1 locked; most flows predate it and want the
 * letters, so this taps "Skip to letters" unless `opts.listening` is true (the Listening Land specs).
 */
/** A fresh install opens with the three welcome pages; flows that are not about them skip straight to setup. */
export async function skipWelcome(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^skip$/i }).click();
}

export async function onboard(page: Page, level: 'basic' | 'intermediate' | 'advanced' = 'basic', opts: { listening?: boolean } = {}): Promise<void> {
  await page.goto('/');
  await skipWelcome(page);
  // Click, then assert: check() can race the first render and report "did not change its state".
  for (const name of [/mint owl/i, new RegExp(level, 'i')]) {
    const radio = page.getByRole('radio', { name });
    // Retry the click: under parallel load the first click can land before React attaches its handler.
    await expect(async () => {
      await radio.click({ force: true });
      await expect(radio).toBeChecked({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
  }
  await page.getByRole('button', { name: /start my adventure/i }).click();
  if (level === 'basic' && opts.listening !== true) {
    await page.getByRole('button', { name: /^skip to letters$/i }).click();
    // The choice is saved before World 1 shows; later steps rewrite the profile, so do not race them.
    await expect(page.getByRole('button', { name: /^play s a t p/i })).toBeVisible();
  }
}

/** Holds the grown-up button for 2 seconds, then types the two-digit answer on the gate keypad. */
export async function passParentGate(page: Page): Promise<void> {
  const hold = page.getByRole('button', { name: /hold for grown-ups/i });
  const box = await hold.boundingBox();
  if (!box) throw new Error('no hold button');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2300);
  await page.mouse.up();
  const q = (await page.getByText(/what is \d+ (times|plus) \d+/i).textContent()) ?? '';
  const [a = 0, b = 0] = (q.match(/\d+/g) ?? []).map(Number);
  const answer = /times/.test(q) ? a * b : a + b;
  const keypad = page.getByRole('group', { name: /number keypad/i });
  for (const digit of String(answer)) await keypad.getByRole('button', { name: digit, exact: true }).click();
}

/** Speed sounds is the first lesson step when the child knows 3+ sounds; it is not scored and takes ~40 s, so tests skip it. */
export async function skipSpeedSounds(page: Page): Promise<void> {
  const skip = page.locator('.speed').getByRole('button', { name: 'Skip' });
  await skip.or(page.getByRole('button', { name: /i am ready to play/i })).first().waitFor();
  if (await skip.isVisible()) await skip.click();
}

/**
 * Test seed: marks every unit before `unitId` as done in the saved progress (IndexedDB, as the app stores it), then
 * reloads, so a late unit is open on the map. Call after `onboard`; it ends on the map of the (only) profile.
 * Basic explorers get short lessons by default now; the profile is set to full lessons here (the e2e flows predate short
 * lessons) unless `opts.short` is true.
 */
export async function unlockThrough(page: Page, unitId: string, opts: { short?: boolean } = {}): Promise<void> {
  const dir = join(process.cwd(), 'packages/content/src/worlds');
  const all = readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
    .flatMap((f) => (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { units: { id: string }[] }).units.map((u) => u.id));
  const done = all.slice(0, all.indexOf(unitId));
  await page.evaluate(async ([ids, short]) => {
    const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('phonix'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const rows = db.transaction('kv').objectStore('kv');
    const get = (key: string) => new Promise<{ value: unknown } | undefined>((res) => { const r = rows.get(key); r.onsuccess = () => res(r.result); });
    const profiles = (await get('profiles'))?.value as { id: string; shortLessons?: boolean }[];
    const id = profiles[0]?.id ?? '';
    await new Promise<void>((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ key: 'profiles', value: profiles.map((p) => ({ ...p, shortLessons: short })) }); t.oncomplete = () => res(); });
    const unitResults = Object.fromEntries(ids.map((u) => [u, { bestStars: 3, attempts: 1, masteredOn: '2026-11-01' }]));
    const progress = { schemaVersion: 1, profileId: id, unitResults, srs: {}, playDays: [], lessonsByDay: {}, minutesByDay: {}, stickers: [], owlItems: [], equipped: [], badges: [], wordsRead: 0, gamesPlayed: [], memoryPlayedOn: null };
    await new Promise<void>((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ key: `progress:${id}`, value: progress }); t.oncomplete = () => res(); });
    db.close();
  }, [done, opts.short === true] as const);
  await page.reload();
  await page.getByRole('button', { name: /mint owl/i }).click();
}

/** "Does it start with ...?": try yes; if that was the wrong one it is disabled and the other is the answer. Waits for the next round. */
export async function solveHunt(page: Page): Promise<void> {
  const picture = page.locator('.hunt__picture');
  const before = await picture.getAttribute('aria-label');
  const yes = page.getByRole('button', { name: 'Yes', exact: true });
  const no = page.getByRole('button', { name: 'No', exact: true });
  await yes.click();
  if (await yes.isDisabled() && await no.isEnabled()) await no.click();
  await page.waitForFunction((was) => document.querySelector('.hunt__picture')?.getAttribute('aria-label') !== was, before, { timeout: 20_000 });
}

/** Plays the "Does it start with ...?" step through to its end when it is showing (unscored; every unit with pictured consonants has one). */
export async function finishHunt(page: Page): Promise<void> {
  const choices = page.locator('.hunt__choices');
  await choices.or(page.locator('.options--bubble, .stones, .shell')).first().waitFor();
  for (let i = 0; i < 8 && await choices.isVisible(); i++) await solveHunt(page);
}


/**
 * Switches the (only) explorer to full lessons (Basic explorers get short lessons by default), then reloads and opens the map.
 * For the flows that play both games, the full speed-sounds drill with its finale, and so on.
 */
export async function fullLessons(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: /^play/i }).first()).toBeVisible(); // the profile is saved before the map shows
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('phonix'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const rows = db.transaction('kv').objectStore('kv');
    const profiles = await new Promise<{ id: string }[]>((res) => { const r = rows.get('profiles'); r.onsuccess = () => res((r.result as { value: { id: string }[] }).value); });
    await new Promise<void>((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ key: 'profiles', value: profiles.map((p) => ({ ...p, shortLessons: false })) }); t.oncomplete = () => res(); });
    db.close();
  });
  await page.reload();
  await page.getByRole('button', { name: /mint owl/i }).click();
}

/**
 * Back to the map after a lesson, past the mastery gate: a unit not mastered on its check (the bots guess, so scores vary)
 * shows "Play again" and holds the next unit until it is played a second time. `replay` plays that second round.
 */
export async function backToMapPastGate(page: Page, replay: () => Promise<void>): Promise<void> {
  await page.getByRole('button', { name: /back to the map/i }).click();
  await page.locator('.map__path').first().waitFor();
  const again = page.getByRole('button', { name: /^play again/i });
  if (await again.count() === 0) return;
  await again.click();
  await replay();
  await page.getByRole('button', { name: /back to the map/i }).click();
  await page.locator('.map__path').first().waitFor();
  await expect(page.getByRole('button', { name: /^play again/i })).toHaveCount(0);
}

/** Whether the stored progress marks `unitId` mastered (80%+ on its check). */
export async function isMastered(page: Page, unitId: string): Promise<boolean> {
  return page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('phonix'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const rows = db.transaction('kv').objectStore('kv');
    const get = (key: string) => new Promise<{ value: unknown } | undefined>((res) => { const r = rows.get(key); r.onsuccess = () => res(r.result); });
    const profiles = (await get('profiles'))?.value as { id: string }[];
    const progress = (await get(`progress:${profiles[0]?.id ?? ''}`))?.value as { unitResults: Record<string, { masteredOn: string | null }> };
    db.close();
    return typeof progress.unitResults[id]?.masteredOn === 'string';
  }, unitId);
}
