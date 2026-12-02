import { describe, expect, it } from 'vitest';
import { createRng, pickHuntRounds, resolveUnit } from '@phonix/core';
import { allUnits, GRAPHEMES, PICTURE_ALTERNATIVES, pictureAlternatives, pictureBank, picturesThrough, wordBankThrough } from './index';

describe('picture alternative names (sound hunt)', () => {
  it('every listed word is a pictured word, every entry is "name:first" with a real first-sound grapheme', () => {
    const bank = pictureBank();
    for (const [word, alts] of Object.entries(PICTURE_ALTERNATIVES)) {
      expect(bank.has(word), `${word} is not a pictured word`).toBe(true);
      for (const alt of alts) {
        const [name, first] = alt.split(':');
        expect(name, alt).toBeTruthy();
        expect(name, `${word}: an alternative that is the word itself`).not.toBe(word);
        expect(GRAPHEMES.has(first as string), `${word} -> ${alt}: unknown grapheme`).toBe(true);
      }
    }
  });
  it('the 🐔 hen / chicken clash is listed both ways', () => {
    const alts = pictureAlternatives();
    expect(alts.get('hen')).toContain('ch');
    expect(alts.get('chicken')).toContain('h');
  });
  it('every hunt in the curriculum (all units, both accents, many seeds) avoids pictures whose other name flips the answer', () => {
    const alts = pictureAlternatives();
    const bank = pictureBank();
    const phoneme = (id: string) => GRAPHEMES.get(id)?.phoneme;
    let rounds = 0;
    for (const accent of ['us', 'uk'] as const) {
      for (const ref of allUnits()) {
        const unit = resolveUnit(ref.unit, accent);
        for (let seed = 1; seed <= 12; seed++) {
          const hunt = pickHuntRounds({
            unit, catalog: GRAPHEMES, pictures: picturesThrough(unit.id), wordBank: wordBankThrough(unit.id), pictureBank: bank,
            pictureAlts: alts, rng: createRng(seed),
          });
          for (const r of hunt) {
            rounds++;
            for (const first of alts.get(r.word) ?? []) {
              const saysYes = phoneme(first) === phoneme(r.sound);
              expect(saysYes, `${unit.id}: ${r.word} (${r.picture}) asked about ${r.sound}, but another name starts with ${first}`).toBe(r.yes);
            }
          }
        }
      }
    }
    expect(rounds).toBeGreaterThan(500);
  });
});
