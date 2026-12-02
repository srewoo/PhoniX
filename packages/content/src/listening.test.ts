import { describe, expect, it } from 'vitest';
import { beatCount, LISTENING_GAME_IDS } from '@phonix/core';
import { MANIFEST } from '../../audio/src/manifest';
import {
  allUnits, findUnit, INSTRUCTIONS, knownWordsBefore, PICTURE_ALTERNATIVES, pictureBank, picturesThrough, taughtGraphemesThrough, wordBankThrough, WORLD_UNIT_COUNT_BY_ID, WORLDS,
} from './index';

const world0 = WORLDS.find((w) => w.id === 0)!;
const unitOf = (id: string) => findUnit(id)!.unit;
const texts = (id: string) => unitOf(id).words.map((w) => w.text);

describe('Listening Land content', () => {
  it('is world 0, Basic, before World 1, with four units in the planned order and no storybook', () => {
    expect(WORLDS[0]?.id).toBe(0);
    expect(world0.level).toBe('basic');
    expect(world0.units.map((u) => [u.id, u.title, u.listen?.kind])).toEqual([
      ['w0-u01', 'Rhyme time', 'rhyme'], ['w0-u02', 'Clap the beats', 'beats'], ['w0-u03', 'Sound talk', 'blend'], ['w0-u04', 'I spy', 'spy'],
    ]);
    expect(world0.storybook).toBeUndefined();
    expect(WORLD_UNIT_COUNT_BY_ID[0]).toBe(4);
    expect(allUnits().slice(0, 5).map((r) => r.unit.id)).toEqual(['w0-u01', 'w0-u02', 'w0-u03', 'w0-u04', 'w1-u01']);
  });
  it('teaches nothing: no focus, no heart words, no sentences, and each unit plays its own listening game', () => {
    const games = world0.units.map((u) => u.games[0]);
    expect(games).toEqual(['rhyme-time', 'clap-beats', 'sound-talk', 'i-spy']);
    for (const u of world0.units) {
      expect([u.focus, u.heartWords, u.sentences, u.rule]).toEqual([[], [], [], undefined]);
      expect(LISTENING_GAME_IDS).toContain(u.games[0]);
      expect(u.games[1]).toBe(u.games[0]);
    }
  });
  it('every word has a picture and a word clip in both accents, and a spoken line exists for every intro and game', () => {
    for (const u of world0.units) {
      for (const w of u.words) {
        expect(w.picture, w.text).toBeTruthy();
        for (const accent of ['us', 'uk'] as const) expect(MANIFEST.clips[`word.${w.text}`]?.[accent], `${accent} ${w.text}`).toBeDefined();
      }
      expect(INSTRUCTIONS[`instruction.listen-intro-${u.listen!.kind}`], u.id).toBeTruthy();
      expect(INSTRUCTIONS[`instruction.${u.games[0]}`], u.id).toBeTruthy();
    }
  });
  it('nothing in the world is written text for the child to read: no letter strings in the owl\'s spoken lines name a letter', () => {
    const lines = Object.entries(INSTRUCTIONS).filter(([k]) => /listen-intro|rhyme-|clap-beats|sound-talk|i-spy|label-drum|skip-letters/.test(k)).map(([, v]) => v);
    expect(lines.length).toBeGreaterThan(10);
    for (const line of lines) expect(line, line).not.toMatch(/\b(letter|spell|write|read)\b/i);
  });
  it('rhyme groups are true rhymes (checked against an independent list) with unambiguous pictures', () => {
    const expected = ['cat hat', 'bee tree', 'moon spoon', 'star car', 'goat boat', 'cake snake', 'bell shell', 'pen ten', 'clock sock'];
    expect(unitOf('w0-u01').listen?.rhymes?.map((g) => g.join(' '))).toEqual(expected);
    // A picture with another common name (hen is also chicken) is not used for rhyme or blend answers.
    for (const id of ['w0-u01', 'w0-u03']) for (const t of texts(id)) expect(PICTURE_ALTERNATIVES[t], `${id} ${t}`).toBeUndefined();
  });
  it('beats come from the stored syllables, or an explicit count, and match an independent truth table', () => {
    const truth: Record<string, number> = {
      sun: 1, fish: 1, bus: 1, tree: 1, rabbit: 2, tiger: 2, spider: 2, pencil: 2, panda: 2, apple: 2, butterfly: 3, banana: 3, elephant: 3, umbrella: 3,
    };
    const words = unitOf('w0-u02').words;
    expect(Object.fromEntries(words.map((w) => [w.text, beatCount(w)]))).toEqual(truth);
    // Where the curriculum already stores syllables they are reused, not repeated.
    for (const w of words.filter((x) => x.syllables)) expect(w.beats, w.text).toBeUndefined();
  });
  it('sound talk uses 3-sound words only; I spy lists easy, continuant first sounds', () => {
    for (const w of unitOf('w0-u03').words) expect(w.graphemes, w.text).toHaveLength(3);
    expect(unitOf('w0-u04').listen?.sounds).toEqual(['s', 'm', 'f', 'sh', 'l']);
  });
  it('is not "taught": its words are not known words, not in the word bank, not borrowed by the hunt, and it teaches no graphemes', () => {
    const only0 = new Set(world0.units.flatMap((u) => u.words.map((w) => w.text)));
    const later = new Set(WORLDS.filter((w) => w.id > 0).flatMap((w) => w.units.flatMap((u) => u.words.map((x) => x.text))));
    const notTaughtAnywhere = [...only0].filter((t) => !later.has(t));
    expect(notTaughtAnywhere).toEqual(expect.arrayContaining(['butterfly', 'banana', 'elephant', 'umbrella']));
    expect(knownWordsBefore('w1-u01')).toEqual([]);
    for (const id of ['w1-u01', 'w3-u09', 'w8-u08']) {
      for (const t of notTaughtAnywhere) {
        expect(knownWordsBefore(id), `${id} ${t}`).not.toContain(t);
        expect(wordBankThrough(id).has(t), `${id} ${t}`).toBe(false);
        expect(picturesThrough(id).has(t), `${id} ${t}`).toBe(false);
      }
    }
    for (const t of notTaughtAnywhere) expect(pictureBank().has(t), t).toBe(false);
    expect(taughtGraphemesThrough('w0-u04')).toEqual([]);
    expect(taughtGraphemesThrough('w1-u01')).toEqual(['s', 'a', 't', 'p']);
    expect(knownWordsBefore('w0-u04')).toEqual([]);
  });
});
