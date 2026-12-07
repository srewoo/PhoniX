import { expect, test } from '@playwright/test';
import { answerUntilRight, finishHunt, fullLessons, onboard, skipSpeedSounds, isMastered } from './helpers';
import { playLesson } from './lessonBot';

const ORIGIN = 'http://localhost:4173';

test('a new explorer completes the first lesson and earns a sticker', async ({ page }) => {
  test.setTimeout(180_000); // real-speed audio: each right answer waits for its sounds
  const external: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN)) external.push(r.url()); });
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await onboard(page);
  await fullLessons(page); // Basic defaults to short lessons; this flow plays the full lesson
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await skipSpeedSounds(page);
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  await finishHunt(page); // "Does it start with ...?" comes right after the meet card

  // Game 1: Sound Pop
  await page.locator('.options--bubble').first().waitFor();
  while (await page.locator('.shell .options--bubble').isVisible() && !(await page.locator('.stones').isVisible())) {
    await answerUntilRight(page);
    if (await page.locator('.stones').isVisible()) break;
  }
  // Game 2: Stepping Stones (unit 1 words have no pictures, so the Basic blending game starts at unit 4)
  await page.locator('.stones').waitFor();
  await playLesson(page);
  await expect(page.getByRole('heading', { name: /you finished s a t p/i })).toBeVisible();
  // Do just the check again: one step, with a control to start it over from the first question.
  await page.getByRole('button', { name: /do the check again/i }).click();
  await expect(page.getByRole('list', { name: 'Step 1 of 1' })).toBeVisible();
  await page.getByRole('button', { name: /start the check again/i }).click();
  await expect(page.locator('.shell__dots li').first()).toHaveClass(/is-now/);
  await page.getByRole('button', { name: /back to the map/i }).click();
  // Mastery gate: a mastered first check opens "i n"; otherwise "s a t p" waits for one more play.
  if (await isMastered(page, 'w1-u01')) await expect(page.getByRole('button', { name: /play i n/i })).toBeVisible();
  else {
    await expect(page.getByRole('button', { name: /^play again s a t p/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /play i n/i })).toHaveCount(0);
  }
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('progress survives a reload', async ({ page }) => {
  await onboard(page);
  // The profile is saved before the map shows, so wait for it before reloading.
  await expect(page.getByRole('button', { name: /play s a t p/i })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /who is learning today/i })).toBeVisible();
});
