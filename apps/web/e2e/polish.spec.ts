import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fullLessons, onboard, backToMapPastGate } from './helpers';
import { playLesson } from './lessonBot';

// Polish round C: split digraphs drawn alone, the morphology meaning step, spoken choices without memory load.

/** Draft clips are long; play every clip faster so these flows stay quick. Harness pacing only. */
async function fastAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function patched(this: AudioBufferSourceNode, ...args: [number?, number?, number?]) {
      this.playbackRate.value = 8;
      return start.apply(this, args);
    };
  });
}

const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations;

test('the Intermediate map and meet card draw a_e as vowel, gap, e (never "a_e")', async ({ page }) => {
  await onboard(page);
  await page.getByRole('tab', { name: /^intermediate/i }).click();
  const play = page.getByRole('button', { name: /^play a, consonant, e$/i });
  await expect(play.locator('.split__gap')).toBeVisible();
  await expect(play).not.toContainText('_');
  await play.click();
  const card = page.getByRole('button', { name: 'Hear the sound a, consonant, e' });
  await expect(card.locator('.split__arc')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('a_e');
  expect(await axe(page)).toEqual([]);
});

test('a World 7 prefix lesson has a meaning step: hear and see the word, pick what it means', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  page.setDefaultTimeout(20_000);
  await fastAudio(page);
  await onboard(page);
  await page.getByRole('tab', { name: /^advanced/i }).click();
  await page.getByRole('button', { name: /play compound words/i }).click();
  await playLesson(page);
  await backToMapPastGate(page, () => playLesson(page));
  await page.getByRole('button', { name: /play un re/i }).click();
  await playLesson(page, { stopAt: '.meaning' });
  await expect(page.locator('.meaning')).toBeVisible();
  await expect(page.getByRole('list', { name: /step \d of \d/i })).toBeVisible();
  const word = ((await page.locator('.meaning .word-card').textContent()) ?? '').trim();
  expect(word).toMatch(/^(un|re)[a-z]+$/);
  const phrases = page.locator('.meaning .meaning__phrase');
  await expect(phrases).toHaveCount(3);
  await expect(page.locator('.meaning .pad__hear')).toHaveCount(3);
  const base = word.replace(/^(un|re)/, '');
  await expect(phrases.filter({ hasText: base })).toHaveCount(3);
  expect(await axe(page)).toEqual([]);
  await playLesson(page);
});

test('a spoken choice: tap says the word and selects, arrows move, Check confirms', async ({ page }) => {
  test.setTimeout(4 * 60_000);
  page.setDefaultTimeout(20_000);
  await fastAudio(page);
  const day1 = new Date('2026-12-01T09:00:00Z');
  await page.clock.setFixedTime(day1);
  await onboard(page);
  await fullLessons(page); // Basic defaults to short lessons; this flow plays the full lesson
  await page.getByRole('button', { name: /play s a t p/i }).click();
  await playLesson(page); // Stepping Stones logs unit 1 words, so one is due tomorrow
  await backToMapPastGate(page, () => playLesson(page));
  await page.clock.setFixedTime(new Date(day1.getTime() + 24 * 60 * 60 * 1000));
  await page.reload();
  await page.getByRole('button', { name: /mint owl/i }).click();
  await page.getByRole('button', { name: /play i n/i }).click();
  const spoken = page.locator('.spoken');
  await playLesson(page, { stopAt: '.spoken' }); // the warm-up brings back a unit 1 word as a spoken item
  await expect(spoken).toBeVisible();
  const shapes = spoken.getByRole('radio');
  await expect(shapes).toHaveCount(3);
  const check = page.getByRole('button', { name: /check/i });
  await expect(check).toBeDisabled();
  await shapes.nth(0).click();
  await expect(shapes.nth(0)).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.shell__feedback--idle')).toBeAttached(); // selecting is not answering
  await page.keyboard.press('ArrowRight');
  await expect(shapes.nth(1)).toHaveAttribute('aria-checked', 'true');
  await expect(shapes.nth(1)).toBeFocused();
  expect(await axe(page)).toEqual([]);
  await page.keyboard.press('Enter');
  await expect(page.locator('.shell__feedback--right, .shell__feedback--again')).toBeAttached();
});
