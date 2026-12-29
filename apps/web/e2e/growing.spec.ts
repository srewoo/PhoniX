import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { onboard, passParentGate } from './helpers';

// Class tab, picked lessons, "Sound out a word", offline use and the shape of the map.

const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations;
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a grown-up picks a lesson in the Class tab and it is the one to play on the map', async ({ page }) => {
  await onboard(page);
  await page.getByRole('button', { name: /switch explorer/i }).click();
  await page.getByRole('button', { name: /^grown-ups$/i }).click();
  await passParentGate(page);
  await page.getByRole('tab', { name: 'Class' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('combobox', { name: /^lesson/i }).selectOption('w2-u01');
  await page.getByRole('button', { name: 'Pick this lesson' }).click();
  await expect(page.getByRole('status')).toContainText('Lesson picked for everyone.');
  expect(await axe(page)).toEqual([]);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.reload();
  await page.getByRole('button', { name: /mint owl/i }).click();
  await expect(page.getByRole('heading', { name: 'Picked for you' })).toBeVisible();
  await expect(page.locator('.hero')).toContainText('Blend Brook, lesson 1 of 8');
});

test('Sound out a word opens from a link, shows each sound, and says so when a word is not taught', async ({ page }) => {
  await page.goto('/#word=ship');
  await expect(page.getByRole('heading', { name: 'Sound out a word' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'The word ship' })).toBeVisible();
  expect(await axe(page)).toEqual([]);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.getByLabel('Type a word').fill('xylophone');
  await page.getByRole('button', { name: 'Show me' }).click();
  await expect(page.getByRole('status')).toContainText('does not teach');
});

test('after one visit the app opens with no network', async ({ page, context }) => {
  await onboard(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // now the service worker answers for the page
  await expect(page.getByRole('button', { name: /mint owl/i })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: /mint owl/i }).click();
  await expect(page.getByRole('button', { name: /^play s a t p/i })).toBeVisible();
});

test('the map has one main action, no sideways scroll, and stones big enough to tap', async ({ page }) => {
  await onboard(page);
  await expect(page.locator('.btn--primary:visible')).toHaveCount(1);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  for (const stone of (await page.locator('.map__path button').all()).slice(0, 6)) {
    const box = await stone.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
  }
});
