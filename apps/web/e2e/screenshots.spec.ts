import { expect, test, type Page } from '@playwright/test';
import { finishHunt, onboard, skipSpeedSounds, skipWelcome } from './helpers';

/** Saves a full-page PNG and fails if the page scrolls sideways at this viewport width. */
async function shoot(page: Page, path: string): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  await page.screenshot({ path, fullPage: true });
}

// Rewrites the tracked PNGs in docs/screenshots, so opt in: SCREENSHOTS=1 npx playwright test screenshots
test.skip(!process.env['SCREENSHOTS'], 'set SCREENSHOTS=1 to regenerate docs/screenshots');

const shots: [name: string, level: RegExp, unit: RegExp][] = [
  ['basic-w1-u01', /^basic/i, /play s a t p/i],
  ['intermediate-w4-u01', /^intermediate/i, /play a, consonant, e/i],
  ['advanced-w7-u01', /^advanced/i, /play compound words/i],
];

for (const width of [400, 1280]) {
  test(`screenshots at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.getByRole('heading', { name: 'Welcome to PhoniX' }).waitFor();
    await shoot(page, `docs/screenshots/${width}-welcome.png`);
    await skipWelcome(page);
    await page.getByRole('button', { name: /start my adventure/i }).waitFor();
    await shoot(page, `docs/screenshots/${width}-onboarding.png`);
    await onboard(page);
    await page.getByRole('tab', { name: /^basic/i }).waitFor();
    await shoot(page, `docs/screenshots/${width}-map.png`);
    for (const [name, level, unit] of shots) {
      await page.getByRole('tab', { name: level }).click();
      await page.getByRole('button', { name: unit }).click();
      await skipSpeedSounds(page);
      await page.getByRole('button', { name: /i am ready to play/i }).waitFor();
      await shoot(page, `docs/screenshots/${width}-${name}-meet.png`);
      await page.getByRole('button', { name: /i am ready to play/i }).click();
      await finishHunt(page);
      await expect(page.getByRole('list', { name: /step [2-5] of [4-7]/i })).toBeVisible();
      await shoot(page, `docs/screenshots/${width}-${name}-game1.png`);
      await page.getByRole('button', { name: /back to the map/i }).click();
    }
  });
}
