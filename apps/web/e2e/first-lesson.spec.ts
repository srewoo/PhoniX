import { expect, test } from '@playwright/test';
import { answerUntilRight, onboard } from './helpers';

const ORIGIN = 'http://localhost:4173';

test('a new explorer completes the first lesson and earns a sticker', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN)) external.push(r.url()); });
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await onboard(page);
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await page.getByRole('button', { name: /i am ready to play/i }).click();

  // Game 1: Sound Pop
  await page.locator('.options--bubble').first().waitFor();
  while (await page.locator('.options--bubble').isVisible()) {
    await answerUntilRight(page);
  }
  // Game 2: Sound Slide
  await page.getByRole('button', { name: /slide the sounds together/i }).waitFor();
  while (await page.getByRole('button', { name: /slide the sounds together/i }).isVisible()) {
    for (const tile of await page.locator('.tile').all()) await tile.click();
    await page.getByRole('button', { name: /slide the sounds together/i }).click();
    await answerUntilRight(page);
  }
  // Check
  for (let i = 0; i < 5; i++) await answerUntilRight(page);

  await expect(page.getByRole('heading', { name: /you finished s a t p/i })).toBeVisible();
  await page.getByRole('button', { name: /back to the map/i }).click();
  await expect(page.getByRole('button', { name: /play i n/i })).toBeVisible();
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
