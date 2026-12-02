import { describe, expect, it } from 'vitest';
import { beatCount, createRng, CHECK_SIZE, type PickRound } from '@phonix/core';
import { findUnit, GRAPHEMES, PICTURE_ALTERNATIVES } from '@phonix/content';
import { GAMES } from './registry';
import { LISTEN_ROUNDS, LISTEN_ROUNDS_SHORT } from './GameHost';
import type { RhymeRound } from './rhyme-time';
import type { BeatRound } from './clap-beats';
import type { HuntRound } from '@phonix/core';

const COUNTS = [LISTEN_ROUNDS_SHORT, CHECK_SIZE, LISTEN_ROUNDS];
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const build = <R,>(unitId: string, seed: number, count?: number): R[] => {
  const unit = findUnit(unitId)!.unit;
  return GAMES[unit.games[0]].buildRounds(unit, { unitId, catalog: GRAPHEMES, rng: createRng(seed), taughtGraphemes: [], knownWords: [], level: 'basic', ...(count ? { count } : {}) }) as unknown as R[];
};

describe('round counts: 6 in a full lesson, 4 in a short one, 5 in the check', () => {
  it('every listening game builds exactly that many rounds for many seeds', () => {
    expect([LISTEN_ROUNDS, LISTEN_ROUNDS_SHORT, CHECK_SIZE]).toEqual([6, 4, 5]);
    for (const id of ['w0-u01', 'w0-u02', 'w0-u03', 'w0-u04']) {
      for (const count of COUNTS) for (const seed of SEEDS) expect(build(id, seed, count), `${id} ${count} seed ${seed}`).toHaveLength(count);
    }
  });
  it('item ids are unique in a lesson and never look like a taught word or sound (w: g: h:), so nothing is reviewed or counted as read', () => {
    for (const id of ['w0-u01', 'w0-u02', 'w0-u03', 'w0-u04']) {
      for (const seed of SEEDS) {
        const ids = build<{ itemId: string }>(id, seed, CHECK_SIZE).map((r) => r.itemId);
        expect(new Set(ids).size, `${id} ${seed}`).toBe(ids.length);
        for (const x of ids) expect(x, x).not.toMatch(/^[gwh]:/);
      }
    }
  });
});

describe('Rhyme time rounds', () => {
  const groups = findUnit('w0-u01')!.unit.listen!.rhymes!;
  const family = (w: string) => groups.findIndex((g) => g.includes(w));
  it('yes pairs rhyme, no pairs do not and start differently; pairs come first, then 2 "which rhymes" rounds', () => {
    for (const count of COUNTS) for (const seed of SEEDS) {
      const rounds = build<RhymeRound>('w0-u01', seed, count);
      const kinds = rounds.map((r) => r.kind);
      expect(kinds, `${count} ${seed}`).toEqual([...Array(count - 2).fill('pair'), 'pick', 'pick']);
      const pairs = rounds.filter((r) => r.kind === 'pair');
      for (const r of pairs) {
        expect(family(r.a) === family(r.b), `${r.a} ${r.b}`).toBe(r.yes);
        if (!r.yes) expect(r.a[0]).not.toBe(r.b[0]);
      }
      expect(pairs.filter((r) => r.yes).length, `${count} ${seed}`).toBe(Math.ceil(pairs.length / 2));
    }
  });
  it('a pick has the rhyming word among 3 different pictures, and the other two do not rhyme with the word', () => {
    for (const seed of SEEDS) for (const r of build<RhymeRound>('w0-u01', seed, CHECK_SIZE)) {
      if (r.kind !== 'pick') continue;
      expect(r.options).toHaveLength(3);
      expect(r.options).toContain(r.answer);
      expect(family(r.answer)).toBe(family(r.target));
      for (const o of r.options.filter((x) => x !== r.answer)) expect(family(o)).not.toBe(family(r.target));
      expect(new Set(r.options.map((o) => r.pictures[o])).size).toBe(3);
      expect(r.pictures[r.target]).not.toBe(r.pictures[r.answer]);
      expect(r.options).not.toContain(r.target);
    }
  });
  it('never repeats a word or a picture inside a lesson', () => {
    for (const seed of SEEDS) {
      const used: string[] = [];
      for (const r of build<RhymeRound>('w0-u01', seed, LISTEN_ROUNDS)) used.push(...(r.kind === 'pair' ? [r.a, r.b] : [r.target, r.answer]));
      expect(new Set(used).size, `seed ${seed}`).toBe(used.length);
    }
  });
});

describe('Clap the beats rounds', () => {
  it('the answer is the stored beat count of the pictured word, and 1, 2 and 3 beats all come up', () => {
    const words = new Map(findUnit('w0-u02')!.unit.words.map((w) => [w.text, w]));
    for (const count of COUNTS) for (const seed of SEEDS) {
      const rounds = build<BeatRound>('w0-u02', seed, count);
      for (const r of rounds) {
        expect(r.beats, r.word).toBe(beatCount(words.get(r.word)!));
        expect(r.picture).toBe(words.get(r.word)!.picture);
      }
      expect(new Set(rounds.map((r) => r.beats))).toEqual(new Set([1, 2, 3]));
      expect(new Set(rounds.map((r) => r.word)).size).toBe(count);
    }
  });
});

describe('Sound talk rounds (the existing blend-by-ear round)', () => {
  it('picture rounds that say the separate sounds: 3 sounds, 3 different pictures, the answer among them', () => {
    const unit = findUnit('w0-u03')!.unit;
    const byText = new Map(unit.words.map((w) => [w.text, w]));
    for (const seed of SEEDS) for (const r of build<PickRound>('w0-u03', seed, CHECK_SIZE)) {
      expect(r.display).toBe('picture');
      expect(r.sounds).toHaveLength(3);
      expect(r.sounds).toEqual(byText.get(r.answer)!.graphemes);
      expect(r.options).toHaveLength(3);
      expect(r.options).toContain(r.answer);
      expect(new Set(r.options.map((o) => r.pictures![o])).size).toBe(3);
      for (const o of r.options) expect(PICTURE_ALTERNATIVES[o], o).toBeUndefined();
    }
  });
});

describe('I spy rounds (the sound hunt on easy sounds)', () => {
  const unit = findUnit('w0-u04')!.unit;
  const sounds = new Set(unit.listen!.sounds);
  it('asks only about the unit\'s easy sounds, with both yes and no answers, and no ambiguous picture', () => {
    const asked = new Set<string>();
    for (const count of COUNTS) for (const seed of SEEDS) {
      const rounds = build<HuntRound>('w0-u04', seed, count);
      for (const r of rounds) {
        expect(sounds.has(r.sound), r.sound).toBe(true);
        asked.add(r.sound);
        const lead = GRAPHEMES.get(r.first)!.phoneme;
        expect(GRAPHEMES.get(r.sound)!.phoneme === lead, `${r.word} ${r.sound}`).toBe(r.yes);
        for (const alt of PICTURE_ALTERNATIVES[r.word] ?? []) {
          const first = alt.split(':')[1]!;
          expect((GRAPHEMES.get(first)?.phoneme === GRAPHEMES.get(r.sound)?.phoneme) === r.yes, `${r.word} also ${alt}`).toBe(true);
        }
      }
      expect(rounds.filter((r) => r.yes).length).toBeGreaterThanOrEqual(2);
      expect(rounds.filter((r) => !r.yes).length).toBeGreaterThanOrEqual(2);
      expect(new Set(rounds.map((r) => r.word)).size).toBe(count);
    }
    expect(asked.size).toBeGreaterThanOrEqual(4);
  });
  it('uses only the unit\'s own words, so their clips are already loaded', () => {
    const own = new Set(unit.words.map((w) => w.text));
    for (const seed of SEEDS) for (const r of build<HuntRound>('w0-u04', seed, LISTEN_ROUNDS)) expect(own.has(r.word)).toBe(true);
  });
});
