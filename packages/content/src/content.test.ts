import { describe, expect, it } from 'vitest';
import { BASE_OPTION, buildMeaningRounds, createRng, fitsClass, plainText, validateCurriculum } from '@phonix/core';
import {
  AFFIX_MEANINGS, GRAPHEMES, INSTRUCTIONS, HEART_WORDS, SENTENCE_POS, WORLDS, WORLD_UNIT_COUNT_BY_ID, allUnits, findUnit, heartWordsThrough, knownWordsBefore, picturesThrough,
  taughtGraphemesThrough, wordBankThrough, worldsForLevel,
} from './index';

const EXPECTED_WORLD_IDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const REQUIRE_ALL = true;

describe('curriculum content', () => {
  it('contains the expected worlds', () => {
    expect(WORLDS.map((w) => w.id)).toEqual(EXPECTED_WORLD_IDS);
  });
  it('passes the curriculum validator, including Sentence Train word classes', () => {
    expect(validateCurriculum(WORLDS, GRAPHEMES, { requireAllWorlds: REQUIRE_ALL, partsOfSpeech: SENTENCE_POS, affixMeanings: AFFIX_MEANINGS })).toEqual([]);
  });
  it('gives the prefix and suffix units of World 7 a meaning round (polish C3)', () => {
    const withMeanings = allUnits().filter((r) => (r.unit.meanings ?? []).length > 0).map((r) => r.unit.id);
    expect(withMeanings).toEqual(['w7-u02', 'w7-u03', 'w7-u04', 'w7-u07', 'w7-u08', 'w7-u14', 'w7-u16', 'w7-u17']);
  });
  it('meaning rounds cannot be solved by grammar: w7-u04 plurals offer the base word, w7-u08 ly words get class-fitting distractors (fix round 1)', () => {
    for (const unitId of ['w7-u02', 'w7-u03', 'w7-u04', 'w7-u07', 'w7-u08', 'w7-u14', 'w7-u16', 'w7-u17']) {
      const unit = findUnit(unitId)!.unit;
      for (let seed = 1; seed <= 20; seed++) {
        const rounds = buildMeaningRounds({ unit, catalog: GRAPHEMES, taughtGraphemes: taughtGraphemesThrough(unitId), meanings: AFFIX_MEANINGS, rng: createRng(seed) });
        for (const r of rounds) {
          const answer = AFFIX_MEANINGS.affixes.get(r.answer)!;
          const fair = r.options.filter((o) => o !== r.answer && (o === BASE_OPTION || fitsClass(answer, AFFIX_MEANINGS.affixes.get(o))));
          expect(fair.length, `${r.itemId} ${r.options.join(',')}`).toBeGreaterThan(0);
          if (unitId === 'w7-u04') expect(r.options, r.itemId).toContain(BASE_OPTION);
          if (r.answer === 'suf-ly') expect(r.options.filter((o) => o === 'suf-ful' || o === 'suf-less'), r.itemId).toEqual([]);
        }
      }
    }
  });
  it('every meaning clip is an instruction with text, so the controller can render it', () => {
    for (const m of AFFIX_MEANINGS.affixes.values()) {
      for (const key of [m.before, m.after].filter((k) => k !== undefined)) expect(INSTRUCTIONS[key as string], key).toBeTruthy();
    }
  });
  it('has 114 units (4 in Listening Land, 110 that teach letters) and three advanced worlds', () => {
    expect(allUnits().length).toBe(114);
    expect(worldsForLevel('advanced').map((w) => w.id)).toEqual([7, 8, 9]);
  });
  it('has globally unique unit ids', () => {
    const ids = allUnits().map((r) => r.unit.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('finds units and filters by level', () => {
    expect(findUnit('w1-u01')?.world.id).toBe(1);
    expect(worldsForLevel('basic').map((w) => w.id)).toEqual([0, 1, 2, 3].filter((id) => EXPECTED_WORLD_IDS.includes(id)));
  });
  it('lists words taught before a unit', () => {
    expect(knownWordsBefore('w1-u01')).toEqual([]);
    expect(knownWordsBefore('w1-u02')).toContain('sat');
  });
  it('every underscore in a title, rule or page is a split digraph the display helper draws (polish C2)', () => {
    const texts = WORLDS.flatMap((w) => [w.title, w.storybook?.title ?? '', ...(w.storybook?.pages ?? []).map((p) => p.text),
      ...w.units.flatMap((u) => [u.title, u.rule ?? ''])]);
    expect(texts.filter((t) => plainText(t).includes('_'))).toEqual([]);
  });
  it('contains no em dash in any learner-facing text', () => {
    expect(JSON.stringify(WORLDS)).not.toContain('—');
  });
});

describe('teaching order helpers', () => {
  it('accumulates focus graphemes through a unit', () => {
    expect(taughtGraphemesThrough('w1-u01')).toEqual(['s', 'a', 't', 'p']);
    expect(taughtGraphemesThrough('w1-u02')).toEqual(['s', 'a', 't', 'p', 'i', 'n']);
  });
  it('exposes unit counts per world', () => {
    expect(WORLD_UNIT_COUNT_BY_ID[1]).toBe(10);
  });
});

describe('heart words', () => {
  it('describes the tricky part of every heart word a unit teaches', () => {
    const all = allUnits().flatMap((r) => r.unit.heartWords);
    expect(all.length).toBeGreaterThan(0);
    for (const h of all) {
      const info = HEART_WORDS[h];
      expect(info, h).toBeDefined();
      expect(info!.shown.toLowerCase()).toBe(h);
      expect(info!.tricky.every((i) => i >= 0 && i < h.length)).toBe(true);
    }
  });
  it('lists heart words taught through a unit', () => {
    expect(heartWordsThrough('w1-u09')).toEqual([]);
    expect(heartWordsThrough('w1-u10')).toEqual(['is', 'the']);
    expect(heartWordsThrough('w2-u08')).toContain('into');
  });
});

describe('lesson lookups', () => {
  it('collects pictures from this unit and every earlier unit only', () => {
    const pics = picturesThrough('w1-u03');
    expect(pics.get('pin')).toBe('📌');
    expect(pics.has('dog')).toBe(false);
  });
  it('exposes every word taught through a unit for review', () => {
    expect(wordBankThrough('w1-u02').get('sat')?.graphemes).toEqual(['s', 'a', 't']);
    expect(wordBankThrough('w1-u02').has('man')).toBe(false);
  });
});
