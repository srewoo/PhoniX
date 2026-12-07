import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fullLessons, onboard, skipSpeedSounds, skipWelcome, backToMapPastGate } from './helpers';
import { playLesson } from './lessonBot';

// Kid-lens UX fixes (docs/product/ux-review-kid-lens.md): corrective feedback, child-driven blending, voice-first Basic.

/** Draft phoneme clips are long; play every clip faster so these flows stay quick. Harness pacing only. */
async function fastAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function patched(this: AudioBufferSourceNode, ...args: [number?, number?, number?]) {
      this.playbackRate.value = 8;
      return start.apply(this, args);
    };
  });
}

const inViewport = async (page: Page, name: RegExp): Promise<boolean> => {
  const box = await page.getByRole('button', { name }).boundingBox();
  const vp = page.viewportSize();
  return !!box && !!vp && box.y >= 0 && box.y + box.height <= vp.height;
};

test('the primary button stays in view on a 400x850 phone (onboarding and meet card)', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 850 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  expect(await inViewport(page, /^next$/i)).toBe(true); // the welcome's main button too
  await skipWelcome(page);
  await expect(page.getByRole('button', { name: /start my adventure/i })).toBeVisible();
  expect(await inViewport(page, /start my adventure/i)).toBe(true);
  await onboard(page);
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await skipSpeedSounds(page);
  await page.getByRole('button', { name: /i am ready to play/i }).waitFor();
  expect(await inViewport(page, /i am ready to play/i)).toBe(true);
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toContainText('▶');
});

test('a second miss shows and says the answer, then the game moves on by itself', async ({ page }) => {
  await fastAudio(page);
  await onboard(page);
  await fullLessons(page); // Basic defaults to short lessons; this flow plays the full lesson
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await skipSpeedSounds(page);
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  while (!(await page.locator('.stones').isVisible())) await playOptionRound(page);
  // One hop is always wrong (every unit 1 word has at least two sounds): miss twice on purpose.
  const hop = page.getByRole('button', { name: /^hop$/i });
  await expect(hop).toContainText('👣');
  for (let miss = 0; miss < 2; miss++) {
    await hop.click();
    await page.getByRole('button', { name: /that is all the sounds/i }).click();
  }
  await expect(page.getByRole('status')).toContainText(/here is the answer/i);
  await expect(page.locator('.shell__feedback .owl--thinking')).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
  const lit = await page.locator('.stone--on').count();
  expect(lit).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.stone--on').first()).not.toHaveText('');
  await expect(page.getByRole('list', { name: /round 2 of/i })).toBeVisible({ timeout: 15_000 });
});

async function playOptionRound(page: Page): Promise<void> {
  const option = page.locator('.options__item:enabled').first();
  await option.click();
  await page.locator('.shell__feedback--right, .shell__feedback--again, .shell__feedback--reveal').first().waitFor();
  const done = page.locator('.shell__feedback--right, .shell__feedback--reveal');
  if (await done.count() > 0) await done.waitFor({ state: 'detached', timeout: 15_000 });
}

test('Sound Slide on Basic: the child joins the sounds, the tiles go, picture options appear', async ({ page }) => {
  test.setTimeout(6 * 60_000);
  page.setDefaultTimeout(20_000);
  await fastAudio(page);
  await onboard(page);
  await fullLessons(page); // Basic defaults to short lessons; this flow plays the full lesson
  for (const unit of [/play s a t p/i, /play i n/i, /play m d/i]) {
    await page.getByRole('button', { name: unit }).click();
    await playLesson(page);
    await backToMapPastGate(page, () => playLesson(page));
  }
  await page.getByRole('button', { name: /play g o/i }).click();
  await skipSpeedSounds(page);
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  // Game 1 is Sound Pop; play it until Sound Slide (game 2) starts.
  for (let guard = 0; guard < 20 && !(await page.locator('.slide').isVisible()); guard++) await playOptionRound(page);
  await page.locator('.slide').waitFor();
  const tiles = page.locator('.slide button.tile');
  const count = await tiles.count();
  expect(count).toBeGreaterThanOrEqual(2);
  await expect(tiles.nth(1)).toBeDisabled(); // sounds join in order
  for (let i = 0; i < count; i++) await page.locator('.slide button.tile:enabled').first().click();
  await expect(page.locator('.slide')).toHaveCount(0);
  const options = page.locator('.options__item');
  await expect(options).toHaveCount(3);
  for (const o of await options.all()) {
    const shown = ((await o.textContent()) ?? '').trim();
    expect(shown).not.toMatch(/[a-z]/); // a picture, never a written word
  }
  await expect(page.getByRole('button', { name: /hear the sounds again/i })).toBeVisible();
});
