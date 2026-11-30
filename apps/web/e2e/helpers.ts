import { expect, type Page } from '@playwright/test';

const RIGHT = '.shell__feedback--right';
const AGAIN = '.shell__feedback--again';

/**
 * Wrong answers are allowed and retried, so a test can try options in order until praise appears.
 * Resolves only once the round has advanced (praise cleared), so the next call sees fresh options.
 */
export async function answerUntilRight(page: Page, optionSelector = '.options__item'): Promise<void> {
  const options = page.locator(optionSelector);
  await options.first().waitFor();
  const count = await options.count();
  for (let i = 0; i < count; i++) {
    await options.nth(i).click();
    // Either praise, or the gentle "again" state for this wrong pick, must be showing.
    await page.locator(`${RIGHT}, ${AGAIN}`).waitFor({ state: 'attached' });
    if (await page.locator(RIGHT).count() > 0) {
      await page.locator(RIGHT).waitFor({ state: 'detached' });
      return;
    }
    await page.locator(AGAIN).waitFor({ state: 'attached' });
  }
  throw new Error('No option produced a right answer');
}

export async function onboard(page: Page): Promise<void> {
  await page.goto('/');
  // Click, then assert: check() can race the first render and report "did not change its state".
  for (const name of [/mint owl/i, /basic/i]) {
    const radio = page.getByRole('radio', { name });
    // Retry the click: under parallel load the first click can land before React attaches its handler.
    await expect(async () => {
      await radio.click({ force: true });
      await expect(radio).toBeChecked({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
  }
  await page.getByRole('button', { name: /start my adventure/i }).click();
}

/** Holds the grown-up button for 2 seconds, then types the two-digit answer on the gate keypad. */
export async function passParentGate(page: Page): Promise<void> {
  const hold = page.getByRole('button', { name: /hold for grown-ups/i });
  const box = await hold.boundingBox();
  if (!box) throw new Error('no hold button');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2300);
  await page.mouse.up();
  const q = (await page.getByText(/what is \d+ (times|plus) \d+/i).textContent()) ?? '';
  const [a = 0, b = 0] = (q.match(/\d+/g) ?? []).map(Number);
  const answer = /times/.test(q) ? a * b : a + b;
  const keypad = page.getByRole('group', { name: /number keypad/i });
  for (const digit of String(answer)) await keypad.getByRole('button', { name: digit, exact: true }).click();
}
