import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createLesson, createRng, lessonWords, pickChallengeWord, resolveUnit, type Level } from '@phonix/core';
import {
  AFFIX_MEANINGS, allUnits, GRAPHEMES, heartWordsThrough, knownWordsBefore, pictureBank, picturesThrough, taughtGraphemesThrough, wordBankThrough,
} from './index';

const clips = (JSON.parse(readFileSync(resolve(__dirname, '../../audio/public/audio/manifest.json'), 'utf8')) as { clips: Record<string, unknown> }).clips;
const hasAudio = (text: string) => `word.${text}` in clips;

describe('challenge word over the whole curriculum', () => {
  it('every unit gets a word (or none) that uses a focus sound, has a clip and is stable', () => {
    for (const ref of allUnits()) {
      const unit = resolveUnit(ref.unit, 'us');
      const input = { unit, worldUnits: ref.world.units.map((u) => resolveUnit(u, 'us')), taught: taughtGraphemesThrough(unit.id), used: unit.words.slice(0, 4).map((x) => x.text), hasAudio };
      const picked = pickChallengeWord(input);
      expect(pickChallengeWord(input)?.text, unit.id).toBe(picked?.text);
      if (!picked) continue;
      expect(hasAudio(picked.text), `${unit.id} ${picked.text} has a clip`).toBe(true);
      expect(picked.graphemes.some((g) => unit.focus.includes(g)), `${unit.id} ${picked.text} uses a focus sound`).toBe(true);
      expect(input.used, unit.id).not.toContain(picked.text);
    }
  });
  it('letter-sound units almost always offer one', () => {
    const letterUnits = allUnits().filter((r) => r.world.id <= 6);
    const offered = letterUnits.filter((r) => pickChallengeWord({
      unit: r.unit, worldUnits: r.world.units, taught: taughtGraphemesThrough(r.unit.id), used: r.unit.words.slice(0, 4).map((x) => x.text), hasAudio,
    }));
    expect(offered.length / letterUnits.length).toBeGreaterThan(0.9);
  });
  it('every offered word, for every unit, level and accent, uses only sounds taught by that unit (real lessons, no fake used list)', () => {
    let offered = 0;
    for (const level of ['basic', 'intermediate', 'advanced'] as Level[]) {
      for (const accent of ['us', 'uk'] as const) {
        for (const ref of allUnits()) {
          const unit = resolveUnit(ref.unit, accent);
          const taught = new Set(taughtGraphemesThrough(unit.id));
          const lesson = createLesson({
            unit, catalog: GRAPHEMES, taughtGraphemes: [...taught], knownWords: knownWordsBefore(unit.id), rng: createRng(5), level,
            pictures: picturesThrough(unit.id), wordBank: wordBankThrough(unit.id), pictureBank: pictureBank(),
            heartPool: heartWordsThrough(unit.id), affixMeanings: AFFIX_MEANINGS, dueItemIds: [], now: 1,
          });
          const picked = pickChallengeWord({
            unit, worldUnits: ref.world.units.map((u) => resolveUnit(u, accent)), taught: [...taught], used: lessonWords(lesson), hasAudio,
          });
          if (!picked) continue;
          offered++;
          const untaught = picked.graphemes.filter((g) => !taught.has(g));
          expect(untaught, `${level}/${accent} ${unit.id} ${picked.text}`).toEqual([]);
        }
      }
    }
    expect(offered).toBeGreaterThan(100);
  });
});
