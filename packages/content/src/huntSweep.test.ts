import { describe, expect, it } from 'vitest';
import { createRng, pickHuntRounds, resolveUnit, type HuntRound } from '@phonix/core';
import { allUnits, findUnit, GRAPHEMES, pictureAlternatives, pictureBank, picturesThrough, wordBankThrough } from './index';

const roundsFor = (unitId: string, seed: number): HuntRound[] => {
  const unit = resolveUnit(findUnit(unitId)!.unit, 'us');
  return pickHuntRounds({ unit, catalog: GRAPHEMES, pictures: picturesThrough(unitId), wordBank: wordBankThrough(unitId), pictureBank: pictureBank(), pictureAlts: pictureAlternatives(), rng: createRng(seed) });
};
const phoneme = (id: string) => GRAPHEMES.get(id)?.phoneme;

describe('sound hunt over the whole curriculum', () => {
  it('every unit either has no hunt or a sound one: 4 to 6 pictured rounds, right yes/no', () => {
    for (const { unit } of allUnits()) {
      for (const seed of [1, 2, 3]) {
        const rounds = roundsFor(unit.id, seed);
        if (rounds.length === 0) continue;
        expect(rounds.length, unit.id).toBeGreaterThanOrEqual(4);
        expect(rounds.length, unit.id).toBeLessThanOrEqual(6);
        const yes = rounds.filter((r) => r.yes).length;
        expect(yes, unit.id).toBeGreaterThanOrEqual(2);
        expect(rounds.length - yes, unit.id).toBeGreaterThanOrEqual(2);
        for (const r of rounds) {
          const g = GRAPHEMES.get(r.sound)!;
          expect(g.kind, `${unit.id} ${r.word}`).toBe('consonant');
          expect(unit.focus.includes(r.sound), `${unit.id} sound ${r.sound} is in the unit focus`).toBe(true);
          const word = pictureBank().get(r.word) ?? wordBankThrough(unit.id).get(r.word)!;
          expect(r.picture).toBeTruthy();
          expect(r.first).toBe(word.graphemes[0]);
          if (r.yes) expect(phoneme(r.first), `${unit.id} ${r.word} starts with ${r.sound}`).toBe(g.phoneme);
          else expect(word.graphemes.map(phoneme), `${unit.id} ${r.word} must not have /${g.phoneme}/ anywhere`).not.toContain(g.phoneme);
        }
      }
    }
  });
  it('the first-sound units of world 1 and the digraph units of world 3 have a hunt (with the picture alternative names applied, as in a real lesson)', () => {
    for (const id of ['w1-u01', 'w1-u02', 'w1-u03', 'w1-u04', 'w1-u05', 'w1-u08', 'w3-u01', 'w3-u02', 'w3-u03', 'w3-u08', 'w3-u09']) expect(roundsFor(id, 1).length, id).toBeGreaterThanOrEqual(4);
  });
  it('th (thin) has its hunt back: the yes rounds are the unambiguous pictured th words (three 3, think), never third or thunder', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rounds = roundsFor('w3-u03', seed);
      expect(rounds.length, `seed ${seed}`).toBeGreaterThanOrEqual(4);
      const yes = rounds.filter((r) => r.yes).map((r) => r.word).sort();
      expect(yes, `seed ${seed}`).toEqual(['think', 'three']);
      for (const r of rounds.filter((x) => !x.yes)) expect(['third', 'thunder']).not.toContain(r.word);
    }
    expect(pictureBank().get('three')?.picture).toBe('3️⃣');
    expect(pictureBank().get('think')?.picture).toBe('🤔');
  });
  it('vowel units, units whose consonants never start a word (ck, ng) or start only unpicturable words (th in this) and the reading worlds have none', () => {
    expect(roundsFor('w3-u04', 1), 'th in this').toEqual([]);
    for (const id of ['w1-u06', 'w1-u10', 'w2-u01', 'w2-u08', 'w3-u05']) expect(roundsFor(id, 1), id).toEqual([]);
    for (const { unit } of allUnits().filter((u) => /^w[78]-/.test(u.unit.id))) expect(roundsFor(unit.id, 1), unit.id).toEqual([]);
  });
  it('keeps c and k as one sound: no cat or kit as a "no" for c or k', () => {
    for (let seed = 1; seed < 40; seed++) for (const r of roundsFor('w1-u05', seed)) if (!r.yes) expect(r.word.startsWith('c') || r.word.startsWith('k')).toBe(false);
  });
});
