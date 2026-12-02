import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { WORLDS, pictureSlug, pictureSrc } from './index';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'audio', 'public', 'pictures');

/** Every picture emoji used anywhere in the curriculum (words, and story pages if they carry one). */
function usedPictures(): Set<string> {
  const used = new Set<string>();
  for (const world of WORLDS) {
    for (const unit of world.units) for (const word of unit.words) if (word.picture) used.add(word.picture);
    for (const page of world.storybook?.pages ?? []) if (page.picture) used.add(page.picture);
  }
  return used;
}

describe('pictureSlug and pictureSrc', () => {
  it('lowercases hex code points and drops the variation selector', () => {
    expect(pictureSlug('🐱')).toBe('1f431');
    expect(pictureSlug('☀️')).toBe('2600');
    expect(pictureSlug('☀')).toBe('2600');
    expect(pictureSlug('3️⃣')).toBe('33-20e3');
    expect(pictureSrc('🕷️')).toBe(pictureSrc('🕷'));
    expect(pictureSrc('🐱')).toBe('pictures/1f431.png');
  });
});

describe('bundled pictures', () => {
  it('has a file for every picture emoji used in the content', () => {
    const used = usedPictures();
    expect(used.size).toBeGreaterThan(100);
    const missing = [...used].filter((e) => !existsSync(join(DIR, `${pictureSlug(e)}.png`)));
    expect(missing).toEqual([]);
  });

  it('has no orphan files (every PNG is used by some word or page)', () => {
    const wanted = new Set([...usedPictures()].map((e) => `${pictureSlug(e)}.png`));
    const orphans = readdirSync(DIR).filter((f) => f.endsWith('.png') && !wanted.has(f));
    expect(orphans).toEqual([]);
  });

  it('ships the licence next to the pictures', () => {
    expect(existsSync(join(DIR, 'LICENSE'))).toBe(true);
  });
});
