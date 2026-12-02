import { expect, test, type Page } from '@playwright/test';
import { onboard, passParentGate, unlockThrough } from './helpers';

/** Real clips are slow; play audio 8x faster. Harness pacing only. */
async function speedUpAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function patched(this: AudioBufferSourceNode, ...args: [number?, number?, number?]) {
      this.playbackRate.value = 8;
      return start.apply(this, args);
    };
  });
}

test('grown-ups area: Short lessons is on for Basic, "I sit with my child" is off, and How to help has the tips', async ({ page }) => {
  await onboard(page);
  await page.getByRole('button', { name: /switch explorer/i }).click();
  await page.getByRole('button', { name: /^grown-ups$/i }).click();
  await passParentGate(page);
  await expect(page.getByText(/sitting with your child/i)).toBeVisible();
  await page.getByRole('tab', { name: 'Explorers' }).click();
  await expect(page.getByRole('checkbox', { name: /short lessons/i })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /i sit with my child/i })).not.toBeChecked();
  await page.getByRole('checkbox', { name: /i sit with my child/i }).click();
  await expect(page.getByRole('checkbox', { name: /i sit with my child/i })).toBeChecked();
  await page.getByRole('tab', { name: 'How to help' }).click();
  expect(await page.getByRole('tabpanel').getByRole('listitem').count()).toBeGreaterThanOrEqual(6);
  await expect(page.getByRole('tabpanel')).toContainText(/not "muh"/i);
});

test('a short lesson (Basic default): speed sounds is one pass with no finale, then on to meet', async ({ page }) => {
  test.setTimeout(120_000);
  await speedUpAudio(page);
  await onboard(page);
  await unlockThrough(page, 'w1-u02', { short: true });
  await page.getByRole('button', { name: /^play i n/i }).click();
  await expect(page.getByRole('list', { name: /round 1 of 1/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.finale')).toHaveCount(0);
});

test('"I sit with my child": the grown-up strip appears after a sound, never blocks, and Try again lists the sound', async ({ page }) => {
  test.setTimeout(120_000);
  await speedUpAudio(page);
  await onboard(page);
  await unlockThrough(page, 'w1-u02', { short: true });
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('phonix'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const profiles = await new Promise<{ id: string }[]>((res) => { const r = db.transaction('kv').objectStore('kv').get('profiles'); r.onsuccess = () => res((r.result as { value: { id: string }[] }).value); });
    await new Promise<void>((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ key: 'profiles', value: profiles.map((p) => ({ ...p, grownUpListening: true })) }); t.oncomplete = () => res(); });
    db.close();
  });
  await page.reload();
  await page.getByRole('button', { name: /mint owl/i }).click();
  await page.getByRole('button', { name: /^play i n/i }).click();
  const strip = page.getByRole('group', { name: /for grown-ups/i });
  await expect(strip).toBeVisible({ timeout: 30_000 });
  await expect(strip).toContainText('For grown-ups');
  await strip.getByRole('button', { name: /try again/i }).click();
  await expect(strip).toBeVisible(); // another turn
  // No further taps: it moves on by itself and the step ends.
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toBeVisible({ timeout: 90_000 });
  await page.getByRole('button', { name: /back to the map/i }).click();
  await page.getByRole('button', { name: /switch explorer/i }).click();
  await page.getByRole('button', { name: /^grown-ups$/i }).click();
  await passParentGate(page);
  await expect(page.getByText(/sounds to practise/i)).toBeVisible();
  await page.getByRole('button', { name: /clear list/i }).click();
  await expect(page.getByText(/sounds to practise/i)).toHaveCount(0);
});
