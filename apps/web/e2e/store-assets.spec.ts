import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { finishHunt, onboard, passParentGate, skipWelcome, solveHunt } from './helpers';

// Chrome Web Store screenshots (1280x800) and the owl artwork for the icons. Opt-in, like the docs screenshots.
test.skip(!process.env['STORE_ASSETS'], 'set STORE_ASSETS=1 to regenerate release/chrome-web-store');
// Phone-sized captures at 2x: the store images frame them beside a headline (release/chrome-web-store/src/compose.html).
test.use({ viewport: { width: 400, height: 820 }, deviceScaleFactor: 2 });

const OUT = 'release/chrome-web-store';
const shoot = async (page: Page, name: string) => {
  mkdirSync(`${OUT}/screenshots`, { recursive: true });
  await page.waitForTimeout(400); // let pictures decode
  await page.screenshot({ path: `${OUT}/screenshots/${name}.png` });
};

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no half-finished animations in the shots
});

test('welcome page and owl artwork', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome to PhoniX' })).toBeVisible();
  await shoot(page, 'welcome');
  const svg = await page.locator('.welcome svg').first().evaluate((el) => el.outerHTML);
  mkdirSync(dirname(`${OUT}/src/owl.svg`), { recursive: true });
  writeFileSync(`${OUT}/src/owl.svg`, svg);
  await skipWelcome(page);
  await expect(page.getByRole('button', { name: /start my adventure/i })).toBeVisible();
  await shoot(page, 'setup');
});

test('Listening Land: map and a rhyme round', async ({ page }) => {
  await onboard(page, 'basic', { listening: true });
  await expect(page.getByRole('heading', { name: 'Listening Land' })).toBeVisible();
  await shoot(page, 'listening-map');
  await page.getByRole('button', { name: /^play rhyme time/i }).click();
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  await page.locator('.hunt__choices, .options__item').first().waitFor();
  await shoot(page, 'listening-rhyme');
});

test('letters: map, meet card, tracing and the sound hunt', async ({ page }) => {
  await onboard(page);
  await expect(page.getByRole('button', { name: /^play s a t p/i })).toBeVisible();
  await shoot(page, 'map');
  await page.getByRole('button', { name: /^play s a t p/i }).click();
  await page.getByRole('button', { name: /i am ready to play/i }).waitFor();
  await shoot(page, 'meet');
  await page.getByRole('button', { name: 'Trace the letter t' }).click();
  const panel = page.getByRole('heading', { name: 'Trace the letter t' });
  await panel.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -16));
  await shoot(page, 'trace');
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  await page.locator('.hunt__choices').waitFor();
  // A "yes" round reads best in a listing: skip rounds whose word does not start with a unit sound.
  for (let i = 0; i < 5; i++) {
    const word = (await page.locator('.hunt__picture').getAttribute('aria-label')) ?? '';
    if (/^(s|a|p|t(?!h))/i.test(word)) break; // starts with a unit sound (not th)
    await solveHunt(page);
  }
  await shoot(page, 'hunt');
  await finishHunt(page);
  await page.locator('.options__item, .stones, .shell').first().waitFor();
  await shoot(page, 'game');
});

test('grown-ups: How to help', async ({ page }) => {
  await onboard(page);
  await page.getByRole('button', { name: /switch explorer/i }).click();
  await page.getByRole('button', { name: /^grown-ups$/i }).click();
  await passParentGate(page);
  await page.getByRole('tab', { name: 'How to help' }).click();
  await expect(page.getByRole('tabpanel')).toContainText(/not "muh"/i);
  await shoot(page, 'grownups-help');
});
