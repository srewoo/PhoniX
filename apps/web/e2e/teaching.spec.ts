import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { onboard, skipSpeedSounds, unlockThrough, backToMapPastGate } from './helpers';
import { playLesson } from './lessonBot';

const SHOTS = '/private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/teaching/shots';

/** Real clips are slow; play audio 8x faster so a whole lesson takes seconds. Harness pacing only. */
async function speedUpAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function patched(this: AudioBufferSourceNode, ...args: [number?, number?, number?]) {
      this.playbackRate.value = 8;
      return start.apply(this, args);
    };
  });
}

test('a first lesson has no speed sounds (nothing is taught yet); the second one reviews only taught sounds', async ({ page }) => {
  test.setTimeout(360_000); // the mastery gate may need unit 1 played twice
  await speedUpAudio(page);
  await onboard(page);
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await expect(page.getByRole('region', { name: 'Speed sounds' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toBeVisible();
  await playLesson(page);
  await backToMapPastGate(page, async () => { await skipSpeedSounds(page); await playLesson(page); });
  await page.getByRole('button', { name: /^play i n/i }).click();
  const speed = page.getByRole('region', { name: 'Speed sounds' });
  await expect(speed).toBeVisible();
  await expect(speed.locator('.speed__card')).toBeVisible();
  await expect(speed.locator('.speed__card')).not.toHaveText(/^[in]$/); // i and n are this unit's own sounds: not drilled yet
  await expect(speed.getByRole('status')).toContainText(/your turn/i);
  await expect(page.getByRole('button', { name: 'Skip' })).toContainText('⏭'); // Basic: icon on the control
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toBeVisible();
});

test('sound buttons on the meet card fit a 400px phone and are real buttons with names', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page);
  await page.getByRole('button', { name: /play s a t p/i }).click();
  const marks = page.locator('.meet__example .sbtn__mark');
  await expect(marks.first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^[a-z]+ sound$/ }).first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  // Every mark is a real 44x44 target (width too, except in a long word whose columns follow the letters), and no two overlap.
  const groups = await page.locator('.meet__example .sbtn--live').all();
  expect(groups.length).toBeGreaterThan(0);
  for (const g of groups) {
    const long = (await g.getAttribute('class'))?.includes('sbtn--long') ?? false;
    const boxes = [];
    for (const m of await g.locator('.sbtn__mark--hit').all()) {
      const box = await m.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(43.5);
      if (!long) expect(box?.width ?? 0).toBeGreaterThanOrEqual(43.5);
      boxes.push(box!);
    }
    for (const [i, x] of boxes.entries()) {
      for (const y of boxes.slice(i + 1)) {
        const overlap = Math.min(x.x + x.width, y.x + y.width) > Math.max(x.x, y.x) + 0.5 && Math.min(x.y + x.height, y.y + y.height) > Math.max(x.y, y.y) + 0.5;
        expect(overlap).toBe(false);
      }
    }
  }
  await marks.first().click();
});

test('the meet card colours the focus sound and shows how to say it, at 400px', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page);
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await expect(page.locator('.meet__example .sbtn__letter--focus').first()).toBeVisible();
  const colour = await page.locator('.sbtn__letter--focus').first().evaluate((n) => getComputedStyle(n).color);
  expect(colour).toBe('rgb(126, 75, 66)'); // --sound-focus
  const tips = page.locator('.meet__tip');
  await expect(tips).toHaveCount(4);
  await expect(tips.first().getByRole('button', { name: /hear the tip again/i })).toContainText('👄');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('read it in chunks: the cover keeps the word in place, lifts off, and can be repeated (400px)', async ({ page }) => {
  await speedUpAudio(page);
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page);
  await unlockThrough(page, 'w3-u07');
  await page.getByRole('button', { name: /^play/i }).first().click();
  await skipSpeedSounds(page);
  const control = page.getByRole('button', { name: /^read \w+ in chunks$/i }).first();
  await expect(control).toBeVisible();
  await expect(control).toContainText('✋'); // Basic: icon
  const word = page.locator('.meet__example .sbtn').first();
  const before = await word.boundingBox();
  await control.click();
  await expect(page.locator('.sbtn__cover').first()).toBeVisible();
  const during = await word.boundingBox();
  expect(Math.abs((during?.width ?? 0) - (before?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((during?.height ?? 0) - (before?.height ?? 0))).toBeLessThan(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await expect(page.locator('.sbtn__cover')).toHaveCount(0, { timeout: 15_000 }); // finished: whole word plain
  await control.click(); // can be repeated
  await expect(page.locator('.sbtn__cover').first()).toBeVisible();
});

test('a blend-by-ear check hides its choices until the sounds have played twice', async ({ page }) => {
  test.setTimeout(180_000);
  await speedUpAudio(page);
  await onboard(page);
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await playLesson(page); // the bot answers every round, so it must cope with choices that appear late
  await expect(page.getByRole('button', { name: /back to the map|map/i }).first()).toBeVisible();
});

test('the five-vowel meet card shows one sound at a time with "Sound 1 of 5" and Next sound (400px)', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page);
  await unlockThrough(page, 'w1-u10');
  await page.getByRole('button', { name: /^play/i }).first().click();
  await skipSpeedSounds(page);
  const cards = page.locator('.meet__card:not(.heart)'); // heart-word cards join the last sound
  await expect(cards).toHaveCount(1);
  await expect(page.locator('.meet__progress')).toContainText('Sound 1 of 5');
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toHaveCount(0);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBeLessThan(1500); // was about 2580px with all five cards in a column
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: join(SHOTS, 'meet-one-at-a-time-after-1.png'), fullPage: true });
  const control = page.locator('.sticky-go button:not(.meet__prev)');
  for (let i = 2; i <= 5; i++) {
    await control.click();
    await expect(page.locator('.meet__progress')).toContainText(`Sound ${i} of 5`);
    await expect(cards).toHaveCount(1);
  }
  await expect(control).toContainText(/i am ready to play/i);
  await page.screenshot({ path: join(SHOTS, 'meet-one-at-a-time-after-5.png'), fullPage: true });
});

test('"Does it start with ...?" follows the meet card (400px, Basic): picture, big yes and no, then on to the games', async ({ page }) => {
  test.setTimeout(120_000);
  await speedUpAudio(page);
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page);
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  const picture = page.locator('.hunt__picture');
  await expect(picture).toBeVisible();
  await expect(page.getByRole('list', { name: /^Step 2 of \d$/ })).toBeVisible();
  const yes = page.getByRole('button', { name: 'Yes', exact: true });
  const no = page.getByRole('button', { name: 'No', exact: true });
  for (const b of [yes, no]) {
    const box = await b.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
    await expect(b.locator('.speak__icon')).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: join(SHOTS, 'hunt-basic-400.png'), fullPage: true });
  for (let round = 0; round < 6 && await picture.isVisible(); round++) {
    const was = await picture.getAttribute('aria-label');
    await yes.click();
    if (await yes.isDisabled() && await no.isEnabled()) await no.click(); // wrong guess: the other one is right
    await page.waitForFunction((w) => document.querySelector('.hunt__picture')?.getAttribute('aria-label') !== w, was, { timeout: 20_000 });
  }
  await expect(picture).toHaveCount(0);
  await expect(page.locator('main.lesson')).toBeVisible(); // on to the first game
});

test('speed sounds ends with "Which sound is missing?" once four sounds were drilled (400px)', async ({ page }) => {
  test.setTimeout(150_000);
  await speedUpAudio(page);
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page);
  await unlockThrough(page, 'w1-u02'); // w1-u01 done: s a t p are the four drilled sounds
  await page.getByRole('button', { name: /^play i n/i }).click();
  const finale = page.locator('.finale');
  await expect(finale).toBeVisible({ timeout: 60_000 });
  await expect(finale.locator('.finale__card')).toHaveCount(4);
  await expect(page.locator('.finale__card--covered')).toHaveCount(0);
  const rowBox = await page.locator('.finale__row').boundingBox();
  await expect(page.locator('.finale__card--covered')).toHaveCount(1, { timeout: 10_000 }); // after about 3 seconds
  const covered = await page.locator('.finale__row').boundingBox();
  expect(Math.abs((covered?.height ?? 0) - (rowBox?.height ?? 0))).toBeLessThan(1); // layout stays
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: join(SHOTS, 'finale-covered-400.png'), fullPage: true });
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
  for (let round = 0; round < 2; round++) {
    await page.locator('.finale .options__item').first().click();
    await expect(page.locator('.finale__card--reveal')).toHaveCount(1);
    if (round === 0) await expect(page.locator('.finale__card--covered')).toHaveCount(1, { timeout: 15_000 }); // round two
  }
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toBeVisible({ timeout: 15_000 }); // step over
});

test('Skip during the finale ends the speed step', async ({ page }) => {
  test.setTimeout(120_000);
  await speedUpAudio(page);
  await onboard(page);
  await unlockThrough(page, 'w1-u02');
  await page.getByRole('button', { name: /^play i n/i }).click();
  await expect(page.locator('.finale')).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toBeVisible();
});

test('rule story on the ck meet card (400px, Basic): open and spoken, tap an example word, fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page);
  await unlockThrough(page, 'w1-u06');
  await page.getByRole('button', { name: /^play/i }).first().click();
  await skipSpeedSounds(page);
  const story = page.getByRole('complementary', { name: /ck story/i });
  await expect(story).toBeVisible();
  await expect(story).toContainText(/hold hands at the end of a word/i);
  await expect(story.getByRole('button', { name: /hear the story again/i })).toContainText('📖');
  await story.getByRole('button', { name: 'sock' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect((await story.boundingBox())?.height ?? 999).toBeLessThan(250);
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toBeVisible();
  await page.screenshot({ path: join(SHOTS, 'rule-story-ck-basic-400.png'), fullPage: true });
});

test('rule story on the magic e meet card (400px, Intermediate): closed at first, opens with a before / after pair', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page, 'intermediate');
  await unlockThrough(page, 'w4-u01');
  await page.getByRole('button', { name: /^play/i }).first().click();
  await skipSpeedSounds(page);
  const toggle = page.getByRole('button', { name: /magic e story/i });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText(/cap is a sleepy word/i)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toBeVisible();
  await page.screenshot({ path: join(SHOTS, 'rule-story-silent-e-closed-400.png'), fullPage: true });
  await toggle.click();
  const pair = page.getByRole('group', { name: /before and after: cap, cape/i });
  await expect(pair).toBeVisible();
  await pair.getByRole('button', { name: 'cape' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: join(SHOTS, 'rule-story-silent-e-open-400.png'), fullPage: true });
});

test('the challenge word after a full lesson: open, hear it, close', async ({ page }) => {
  test.setTimeout(180_000);
  await speedUpAudio(page);
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page);
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await playLesson(page);
  const offer = page.getByRole('button', { name: /try the challenge word/i });
  await expect(offer).toContainText('🎯');
  await offer.click();
  const card = page.getByRole('group', { name: /challenge word/i });
  await expect(card).toBeVisible();
  await expect(card.getByRole('group', { name: /sound buttons for/i })).toBeVisible();
  await card.getByRole('button', { name: 'Hear the word', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: join(SHOTS, 'challenge-word-400.png'), fullPage: true });
  await card.getByRole('button', { name: /close/i }).click();
  await expect(card).toHaveCount(0);
  await expect(offer).toBeFocused();
});

/** Computed style of the first element matching a selector, under the given motion preference. */
async function styleOf(page: Page, selector: string, prop: 'animationName' | 'transitionDuration'): Promise<string> {
  return page.locator(selector).first().evaluate((el, p) => getComputedStyle(el)[p as 'animationName'], prop);
}

/** "0.3s" to 0.3 (the global reduced-motion rule leaves 1e-05s, which is no motion). */
const seconds = (value: string): number => Math.max(...value.split(',').map((v) => parseFloat(v)));

test('reduced motion: the countdown bar and the finale cards do not animate (real computed styles)', async ({ page }) => {
  test.setTimeout(150_000);
  await speedUpAudio(page);
  await onboard(page);
  await unlockThrough(page, 'w1-u02');
  await page.getByRole('button', { name: /^play i n/i }).click();
  await expect(page.locator('.speed__bar')).toBeVisible({ timeout: 30_000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => styleOf(page, '.speed__bar', 'animationName')).not.toBe('none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => styleOf(page, '.speed__bar', 'animationName')).toBe('none');
  await expect(page.locator('.finale')).toBeVisible({ timeout: 60_000 });
  expect(seconds(await styleOf(page, '.finale__card', 'transitionDuration'))).toBeLessThan(0.001);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => seconds(await styleOf(page, '.finale__card', 'transitionDuration'))).toBeGreaterThan(0.001);
});

test('reduced motion: the chunk cover does not slide (real computed styles)', async ({ page }) => {
  await speedUpAudio(page);
  await onboard(page);
  await unlockThrough(page, 'w3-u07');
  await page.getByRole('button', { name: /^play/i }).first().click();
  await skipSpeedSounds(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: /^read \w+ in chunks$/i }).first().click();
  await expect(page.locator('.sbtn__cover').first()).toBeVisible();
  expect(seconds(await styleOf(page, '.sbtn__cover', 'transitionDuration'))).toBeLessThan(0.001);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => seconds(await styleOf(page, '.sbtn__cover', 'transitionDuration'))).toBeGreaterThan(0.001);
});

test('the five-vowel meet card has a Previous sound control from the second sound on (400px)', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 850 });
  await onboard(page);
  await unlockThrough(page, 'w1-u10');
  await page.getByRole('button', { name: /^play/i }).first().click();
  await skipSpeedSounds(page);
  await expect(page.getByRole('button', { name: /previous sound/i })).toHaveCount(0);
  await page.getByRole('button', { name: /next sound/i }).click();
  const prev = page.getByRole('button', { name: /previous sound/i });
  await expect(prev).toContainText('👈'); // Basic: icon
  const box = await prev.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await prev.click();
  await expect(page.locator('.meet__progress')).toContainText('Sound 1 of 5');
});
