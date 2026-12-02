import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { onboard, passParentGate, skipSpeedSounds, skipWelcome } from './helpers';

const axe = (page: Parameters<typeof onboard>[0]) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

test('onboarding has no axe violations', async ({ page }) => {
  await page.goto('/');
  expect((await axe(page)).violations).toEqual([]);
});

test('map has no axe violations', async ({ page }) => {
  await onboard(page);
  expect((await axe(page)).violations).toEqual([]);
});

test('meet card has no axe violations', async ({ page }) => {
  await onboard(page);
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await skipSpeedSounds(page);
  await page.getByRole('button', { name: /i am ready to play/i }).waitFor();
  expect((await axe(page)).violations).toEqual([]);
});

test('onboarding can be completed with the keyboard only', async ({ page }) => {
  await page.goto('/');
  await skipWelcome(page);
  // The app opens asynchronously; tabbing before it renders would just move focus off the empty body.
  await expect(page.getByRole('heading', { name: /meet your owl/i })).toBeVisible();
  await page.keyboard.press('Tab');
  for (let i = 0; i < 25; i++) {
    const label = await page.evaluate(() => (document.activeElement?.tagName === 'BUTTON' ? document.activeElement.textContent : '') ?? '');
    if (/start my adventure/i.test(label)) break;
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /world|meadow/i }).first()).toBeVisible();
});

test('parent gate keypad has no axe violations and opens the parent area', async ({ page }) => {
  await onboard(page);
  // The profile is saved before the map shows, so wait for it before reloading to the picker.
  await expect(page.getByRole('button', { name: /play s a t p/i })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /^grown-ups$/i }).click();
  await page.getByRole('button', { name: /hold for grown-ups/i }).waitFor();
  const hold = page.getByRole('button', { name: /hold for grown-ups/i });
  const box = await hold.boundingBox();
  await page.mouse.move((box?.x ?? 0) + 10, (box?.y ?? 0) + 10);
  await page.mouse.down();
  await page.waitForTimeout(2300);
  await page.mouse.up();
  const keypad = page.getByRole('group', { name: /number keypad/i });
  await keypad.waitFor();
  expect((await axe(page)).violations).toEqual([]);
  for (const key of await keypad.getByRole('button').all()) {
    const b = await key.boundingBox();
    expect(Math.min(b?.width ?? 0, b?.height ?? 0)).toBeGreaterThanOrEqual(64);
  }
  await page.getByRole('dialog').getByRole('button', { name: /^back$/i }).click();
  await page.getByRole('button', { name: /^grown-ups$/i }).click();
  await passParentGate(page);
  await expect(page.getByRole('tab', { name: 'Progress' })).toBeVisible();
});
