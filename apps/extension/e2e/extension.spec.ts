import { chromium, expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist', import.meta.url));

test('full-tab app: onboarding, full screen button, shared progress, no external requests', async () => {
  const context = await chromium.launchPersistentContext('', {
    headless: false, args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
    viewport: { width: 1280, height: 800 },
  });
  const [worker] = context.serviceWorkers().length ? context.serviceWorkers() : [await context.waitForEvent('serviceworker')];
  const id = new URL(worker!.url()).host;
  const appUrl = `chrome-extension://${id}/app.html`;
  const external: string[] = [];
  context.on('request', (r) => { if (!r.url().startsWith('chrome-extension://')) external.push(r.url()); });
  // The CSP is default-src 'self' (spec section 11): audio, fonts and IndexedDB must still work with no violations.
  const cspViolations: string[] = [];
  const audioLoaded: string[] = [];
  context.on('console', (m) => { if (/content security policy/i.test(m.text())) cspViolations.push(m.text()); });
  context.on('response', (r) => { if (r.url().includes('/audio/') && r.ok()) audioLoaded.push(r.url()); });

  // Playwright cannot click the toolbar icon, so open app.html directly.
  const app = await context.newPage();
  await app.goto(appUrl);
  await expect(app.getByRole('button', { name: /^full screen$/i })).toBeVisible();
  await app.getByRole('button', { name: /^skip$/i }).click(); // first-run welcome pages
  await app.getByRole('radio', { name: /peach owl/i }).check({ force: true });
  await app.getByRole('button', { name: /start my adventure/i }).click();
  // A new Basic explorer starts in Listening Land; "Skip to letters" opens World 1.
  await expect(app.getByRole('button', { name: /^play rhyme time/i })).toBeVisible();
  await app.getByRole('button', { name: /^skip to letters$/i }).click();
  await expect(app.getByRole('button', { name: /^play s a t p/i })).toBeVisible();

  const overflowX = () => app.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const assertFsClear = async () => {
    const fs = app.getByRole('button', { name: /full screen/i });
    await expect(fs).toBeVisible();
    const box = await fs.boundingBox();
    expect(box).not.toBeNull();
    for (const b of await app.getByRole('button').all()) {
      if (!(await b.isVisible()) || (await b.evaluate((el, f) => el === f, await fs.elementHandle()))) continue;
      const o = await b.boundingBox();
      if (!o || !box) continue;
      const hit = o.x < box.x + box.width && o.x + o.width > box.x && o.y < box.y + box.height && o.y + o.height > box.y;
      expect(hit, `overlaps ${await b.innerText()}`).toBe(false);
    }
  };
  // Map and lesson at desktop width.
  await assertFsClear();
  expect(await overflowX()).toBeLessThanOrEqual(0);
  await app.getByRole('button', { name: /play s a t p/i }).click();
  expect(await overflowX()).toBeLessThanOrEqual(0);
  await app.getByRole('button', { name: /i am ready to play/i }).click();
  // The sound hunt ("Does it start with ...?") comes after the meet card: answer it (a wrong guess disables that button).
  for (let i = 0; i < 8 && await app.locator('.hunt__choices').isVisible(); i++) {
    const was = await app.locator('.hunt__picture').getAttribute('aria-label');
    await app.getByRole('button', { name: 'Yes', exact: true }).click();
    if (await app.getByRole('button', { name: 'No', exact: true }).isEnabled()) await app.getByRole('button', { name: 'No', exact: true }).click();
    await app.waitForFunction((w) => document.querySelector('.hunt__picture')?.getAttribute('aria-label') !== w, was, { timeout: 20_000 });
  }
  await app.locator('.options--bubble').first().waitFor();
  expect(audioLoaded.length).toBeGreaterThan(0);
  expect(await app.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((f) => /andika/i.test(f.family) && f.status === 'loaded');
  })).toBe(true);
  expect(await overflowX()).toBeLessThanOrEqual(0);
  await assertFsClear();
  // Lesson at phone width.
  await app.setViewportSize({ width: 400, height: 800 });
  expect(await overflowX()).toBeLessThanOrEqual(0);
  await assertFsClear();
  // Map at phone width after reload (profile persisted, pick it again).
  await app.goto(appUrl);
  await app.getByRole('button', { name: /peach owl/i }).click();
  await expect(app.getByRole('button', { name: /play s a t p/i })).toBeVisible();
  expect(await overflowX()).toBeLessThanOrEqual(0);
  await assertFsClear();

  const second = await context.newPage();
  await second.goto(appUrl);
  await expect(second.getByRole('heading', { name: /who is learning today/i })).toBeVisible();
  await expect(second.getByRole('button', { name: /peach owl/i })).toBeVisible();
  expect(external).toEqual([]);
  expect(cspViolations).toEqual([]);
  await context.close();
});
