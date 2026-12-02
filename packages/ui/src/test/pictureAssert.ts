import { pictureSrc } from '@phonix/content';
import { expect } from 'vitest';

/** The element shows the bundled illustration for `emoji` (an <img>, decorative, with its source in the bundled pictures folder). */
export function expectPicture(el: Element, emoji: string): void {
  const img = el.querySelector('img');
  expect(img, `no <img> inside for ${emoji}`).not.toBeNull();
  expect(img?.getAttribute('src')).toBe(pictureSrc(emoji));
}
