import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { answerUntilRight, onboard, unlockThrough, backToMapPastGate } from './helpers';

const SHOTS = '/private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/teaching/shots';
const RIGHT = '.shell__feedback--right';
const AGAIN = '.shell__feedback--again';
const REVEAL = '.shell__feedback--reveal';

/** Real clips are slow; play audio 8x faster. Harness pacing only. */
async function speedUpAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function patched(this: AudioBufferSourceNode, ...args: [number?, number?, number?]) {
      this.playbackRate.value = 8;
      return start.apply(this, args);
    };
  });
}

/** A screenshot at the current (400px) width; fails if the page scrolls sideways. */
async function shoot(page: Page, name: string): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `horizontal overflow on ${name}`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: join(SHOTS, `w0-${name}.png`), fullPage: true });
}

/** Every control a child taps is at least 44px each way. */
async function expectTargets(page: Page, selector: string): Promise<void> {
  const boxes = await page.locator(selector).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
  expect(boxes.length, selector).toBeGreaterThan(0);
  for (const [w, h] of boxes) { expect(w).toBeGreaterThanOrEqual(43.5); expect(h).toBeGreaterThanOrEqual(43.5); }
}

const feedback = `${RIGHT}, ${AGAIN}, ${REVEAL}`;
async function settle(page: Page): Promise<boolean> {
  await page.locator(feedback).first().waitFor({ state: 'attached', timeout: 10_000 });
  if (await page.locator(`${RIGHT}, ${REVEAL}`).count() === 0) return false;
  await page.locator(`${RIGHT}, ${REVEAL}`).waitFor({ state: 'detached', timeout: 20_000 });
  return true;
}

async function yesNo(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  if (await settle(page)) return;
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await settle(page);
}

async function beats(page: Page): Promise<void> {
  for (const n of [1, 2, 3]) {
    for (let i = 0; i < n; i++) { await page.locator('.drum').click(); await page.waitForTimeout(220); }
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    if (await settle(page)) return;
  }
}

/** Plays a Listening Land lesson to its reward screen, calling `seen` the first time each kind of round shows. */
async function playListening(page: Page, seen: (kind: string) => Promise<void> = async () => undefined): Promise<void> {
  const finished = page.getByRole('heading', { name: /you finished/i });
  const shown = new Set<string>();
  const first = async (kind: string) => { if (!shown.has(kind)) { shown.add(kind); await seen(kind); } };
  for (let guard = 0; guard < 120; guard++) {
    if (await finished.isVisible()) return;
    const ready = page.getByRole('button', { name: /i am ready to play/i });
    if (await ready.isVisible()) { await first('intro'); await ready.click(); continue; }
    if (await page.locator('.drum').isVisible()) { await first('beats'); await beats(page); continue; }
    if (await page.locator('.hunt__choices').isVisible()) {
      await first((await page.locator('.hunt__picture').count()) > 0 ? 'spy' : 'rhyme-pair');
      await yesNo(page);
      continue;
    }
    if (await page.locator('.options__item').first().isVisible()) {
      await page.locator('.pick__choices').waitFor({ timeout: 20_000 }).catch(() => undefined); // Sound talk shows its pictures after the sounds
      await first((await page.locator('.listen__pic').count()) > 0 ? 'rhyme-pick' : 'sound-talk');
      await answerUntilRight(page);
      continue;
    }
    await page.waitForTimeout(150);
  }
  throw new Error('lesson did not finish');
}

test('a new Basic child starts in Listening Land; World 1 waits; "Skip to letters" opens it', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await onboard(page, 'basic', { listening: true });
  await expect(page.getByRole('heading', { name: 'Listening Land' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^play rhyme time/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /s a t p, play listening land first/i })).toBeDisabled();
  await shoot(page, 'map');
  await page.getByRole('button', { name: /^skip to letters$/i }).click();
  await expect(page.getByRole('button', { name: /^play s a t p/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /rhyme time, play when you like/i })).toBeEnabled();
  // The choice sticks after a reload.
  await page.reload();
  await page.getByRole('button', { name: /mint owl/i }).click();
  await expect(page.getByRole('button', { name: /^play s a t p/i })).toBeVisible();
});

test('Rhyme time: intro, yes/no pairs, which-one-rhymes, check, reward and a sticker', async ({ page }) => {
  test.setTimeout(360_000); // the mastery gate may need it played twice
  await page.setViewportSize({ width: 400, height: 900 });
  await speedUpAudio(page);
  await onboard(page, 'basic', { listening: true });
  await page.getByRole('button', { name: /^play rhyme time/i }).click();
  await playListening(page, async (kind) => {
    await shoot(page, `rhyme-${kind}`);
    if (kind === 'rhyme-pair') {
      await expectTargets(page, '.hunt__btn, .listen__pic, .big-listen');
      expect(await page.locator('.listen__pic').count()).toBe(2);
    }
    if (kind === 'rhyme-pick') await expectTargets(page, '.options__item, .listen__pic');
  });
  await expect(page.getByRole('heading', { name: /you finished rhyme time/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /redo|do the check again/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /try the challenge word/i })).toHaveCount(0);
  await shoot(page, 'reward');
  await backToMapPastGate(page, () => playListening(page));
  // The next unit unlocked (after a second play if the check was not mastered); the sticker is in the book.
  await expect(page.getByRole('button', { name: /^play clap the beats/i })).toBeVisible();
  await page.getByRole('button', { name: /^stickers$/i }).click();
  await expect(page.getByRole('img', { name: /sticker for rhyme time/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Listening Land' })).toBeVisible();
});

test('Clap the beats: drum, dots, double tap counts once, Check', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 400, height: 900 });
  await speedUpAudio(page);
  await onboard(page, 'basic', { listening: true });
  await unlockThrough(page, 'w0-u02');
  await page.getByRole('button', { name: /^play clap the beats/i }).click();
  await shoot(page, 'beats-intro');
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  await expect(page.locator('.drum')).toBeVisible();
  await expectTargets(page, '.drum, .btn, .big-listen');
  const drum = page.locator('.drum');
  await drum.dblclick(); // two taps a few ms apart: one beat
  await expect(page.locator('.beats__dot')).toHaveCount(1);
  await page.waitForTimeout(250);
  await drum.click();
  await expect(page.locator('.beats__dot')).toHaveCount(2);
  await shoot(page, 'beats');
  await playListening(page, async () => undefined);
  await expect(page.getByRole('heading', { name: /you finished clap the beats/i })).toBeVisible();
});

test('Sound talk and I spy open with the owl and play their games', async ({ page }) => {
  test.setTimeout(420_000); // the mastery gate may need a unit played twice
  await page.setViewportSize({ width: 400, height: 900 });
  await speedUpAudio(page);
  await onboard(page, 'basic', { listening: true });
  await unlockThrough(page, 'w0-u03');
  await page.getByRole('button', { name: /^play sound talk/i }).click();
  await shoot(page, 'blend-intro');
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  await page.locator('.pick__choices').waitFor({ timeout: 30_000 });
  await expectTargets(page, '.options__item, .big-listen');
  expect(await page.locator('.options__item').count()).toBe(3);
  await shoot(page, 'blend');
  await playListening(page);
  await backToMapPastGate(page, () => playListening(page));
  await page.getByRole('button', { name: /^play i spy/i }).click();
  await shoot(page, 'spy-intro');
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  await expect(page.locator('.hunt__choices')).toBeVisible();
  await expectTargets(page, '.hunt__btn, .big-listen');
  await shoot(page, 'spy');
  await playListening(page);
  await expect(page.getByRole('heading', { name: /you finished i spy/i })).toBeVisible();
  // All four done: World 1 is open without skipping.
  await page.getByRole('button', { name: /back to the map/i }).click();
  await expect(page.getByRole('button', { name: /^play s a t p/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /^skip to letters$/i })).toHaveCount(0);
});
