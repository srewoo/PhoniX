import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { onboard } from './helpers';

const SHOTS = '/private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/teaching/shots';

/** Stroke points of t (UK print: the stem, then the bar) in the 0..100 box. */
const T_STEM: readonly [number, number][] = [[46, 16], [46, 76]];
const T_BAR: readonly [number, number][] = [[32, 38], [62, 38]];

async function openTrace(page: Page): Promise<void> {
  await onboard(page);
  await page.getByRole('button', { name: /^play s a t p/i }).first().click();
  const skip = page.locator('.speed').getByRole('button', { name: 'Skip' });
  await skip.or(page.getByRole('button', { name: 'Trace the letter t' })).first().waitFor();
  if (await skip.isVisible()) await skip.click();
  await page.getByRole('button', { name: 'Trace the letter t' }).click();
  await expect(page.getByRole('heading', { name: 'Trace the letter t' })).toBeVisible();
}

async function box(page: Page) {
  const b = await page.getByRole('img', { name: /Tracing area for the letter t/ }).boundingBox();
  if (!b) throw new Error('no canvas');
  return (p: readonly [number, number]) => ({ x: b.x + (p[0] / 100) * b.width, y: b.y + (p[1] / 100) * b.height });
}

async function drag(page: Page, pts: readonly [number, number][], steps = 12): Promise<void> {
  const at = await box(page);
  const a = at(pts[0] as [number, number]); const z = at(pts[pts.length - 1] as [number, number]);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(z.x, z.y, { steps });
  await page.mouse.up();
}

test('tracing a letter with the pointer: strokes in order, praise, no page scroll, no overflow at 400px', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await openTrace(page);
  const svg = page.getByRole('img', { name: /Tracing area for the letter t/ });
  expect(await svg.evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
  const size = await svg.boundingBox();
  expect(size && size.width).toBeGreaterThan(200);
  expect(size && size.width).toBeLessThanOrEqual(400);
  // Wrong stroke first: gentle reset with the hint, nothing breaks.
  await drag(page, T_BAR);
  await expect(page.getByText('Start at the green dot.')).toBeVisible();
  // Mid-stroke screenshot: the stem, half drawn.
  const at = await box(page);
  const a = at([46, 16]); const mid = at([46, 48]);
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(mid.x, mid.y, { steps: 8 });
  await page.screenshot({ path: join(SHOTS, 'trace-mid-stroke.png') });
  const end = at([46, 76]); // (a full-page screenshot mid-gesture would resize the viewport, so this one is viewport-only)
  await page.mouse.move(end.x, end.y, { steps: 8 }); await page.mouse.up();
  await expect(page.locator('.trace__guide.is-done')).toHaveCount(1);
  await drag(page, T_BAR);
  await expect(page.getByText(/you wrote it/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /trace again/i })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: join(SHOTS, 'trace-done.png'), fullPage: true });
  await page.getByRole('button', { name: /^done$/i }).click();
  await expect(page.getByRole('heading', { name: /trace the letter/i })).toHaveCount(0);
});

test('Show me works without tracing, and the open panel has no axe violations', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await openTrace(page);
  await page.getByRole('button', { name: /show me/i }).click();
  await expect(page.locator('.trace__finger')).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});

test('the owl guide echoes the spoken instruction in a bubble at 400px', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await onboard(page);
  await page.getByRole('button', { name: /^play s a t p/i }).first().click();
  await expect(page.getByTestId('owl-guide')).toBeVisible();
  await expect.poll(async () => page.getByTestId('owl-bubble').getAttribute('data-text'), { timeout: 8000 }).toMatch(/\S/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: join(SHOTS, 'owl-bubble.png'), fullPage: true });
});
