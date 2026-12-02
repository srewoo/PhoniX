import { describe, expect, it } from 'vitest';
import { lessonWords, pickChallengeWord } from './challenge';
import type { Unit, Word } from '../model/schema';

const w = (text: string, graphemes: string[]): Word => ({ text, graphemes });
const unitOf = (id: string, focus: string[], words: Word[]): Unit => ({
  id, title: 'T', focus, words, nonsense: [], heartWords: [], sentences: [], games: ['sound-pop', 'word-fishing'],
});
const U1 = unitOf('w3-u01', ['sh'], [w('ship', ['sh', 'i', 'p']), w('shop', ['sh', 'o', 'p']), w('shut', ['sh', 'u', 't']), w('fish', ['f', 'i', 'sh']), w('shell', ['sh', 'e', 'll']), w('dish', ['d', 'i', 'sh'])]);
const U2 = unitOf('w3-u02', ['ch'], [w('chip', ['ch', 'i', 'p']), w('chop', ['ch', 'o', 'p']), w('chin', ['ch', 'i', 'n']), w('much', ['m', 'u', 'ch']), w('chest', ['ch', 'e', 's', 't']), w('chimp', ['ch', 'i', 'm', 'p'])]);
const base = { worldUnits: [U1, U2], taught: ['s', 'sh', 'i', 'p', 'o', 'u', 't', 'f', 'e', 'll', 'd'], hasAudio: () => true };

describe('pickChallengeWord', () => {
  it('never offers a unit word with a sound that is not taught yet (own branch too)', () => {
    const unit = unitOf('w7-u05', ['sh'], [w('shimmer', ['sh', 'i', 'mm', 'er']), w('shift', ['sh', 'i', 'f', 't'])]);
    const picked = pickChallengeWord({ ...base, unit, worldUnits: [unit], used: [] });
    expect(picked?.text).toBe('shift');
    expect(pickChallengeWord({ ...base, unit, worldUnits: [unit], used: ['shift'] })).toBeUndefined();
  });
  it('prefers an unused unit word with the most graphemes the lesson did not show', () => {
    const picked = pickChallengeWord({ ...base, unit: U1, used: ['ship', 'shop', 'shut'] });
    expect(picked?.text).toBe('shell'); // e and ll are new to the lesson; fish and dish only add f/d
  });
  it('always uses a focus grapheme and never a word the lesson used', () => {
    const picked = pickChallengeWord({ ...base, unit: U1, used: ['shell', 'ship'] });
    expect(picked && picked.graphemes.includes('sh')).toBe(true);
    expect(['shell', 'ship']).not.toContain(picked?.text);
  });
  it('is deterministic: same input, same word, whatever the order of the lists', () => {
    const a = pickChallengeWord({ ...base, unit: U1, used: [] });
    const b = pickChallengeWord({ ...base, unit: { ...U1, words: [...U1.words].reverse() }, used: [] });
    expect(a?.text).toBe(b?.text);
  });
  it('falls back to a same-world word with a focus sound and only taught sounds', () => {
    // every sh word of the unit was used; chest/chimp use s, t, m (not taught here) so they are skipped
    const unit = unitOf('w3-u01', ['sh'], U1.words);
    const world = unitOf('w3-u02', ['ch'], [...U2.words, w('brush', ['b', 'r', 'u', 'sh'])]);
    const picked = pickChallengeWord({ unit, worldUnits: [unit, world], taught: ['sh', 'b', 'r', 'u'], used: U1.words.map((x) => x.text), hasAudio: () => true });
    expect(picked?.text).toBe('brush');
    const none = pickChallengeWord({ unit, worldUnits: [unit, world], taught: ['sh', 'u'], used: U1.words.map((x) => x.text), hasAudio: () => true });
    expect(none).toBeUndefined();
  });
  it('needs a word clip', () => {
    const picked = pickChallengeWord({ ...base, unit: U1, used: [], hasAudio: (t) => t !== 'shell' });
    expect(picked).toBeDefined();
    expect(picked?.text).not.toBe('shell');
    expect(pickChallengeWord({ ...base, unit: U1, used: [], hasAudio: () => false })).toBeUndefined();
  });
  it('does not offer a two-sound word', () => {
    const tiny = unitOf('w3-u03', ['th'], ['a', 'b', 'c', 'd', 'e', 'f'].map((l) => w(`${l}th`, [l, 'th'])));
    expect(pickChallengeWord({ unit: tiny, worldUnits: [tiny], taught: ['th'], used: [], hasAudio: () => true })).toBeUndefined();
  });
});

describe('lessonWords', () => {
  it('collects item ids, answers and options from every round', () => {
    const round = { itemId: 'w:ship', prompt: 'p', options: ['ship', 'sip'], answer: 'ship', display: 'word' as const };
    const sound = { itemId: 'g:sh', prompt: 'p', options: ['sh', 's'], answer: 'sh', display: 'word' as const };
    expect(lessonWords({ warmup: [round], meaning: [], check: [sound] })).toEqual(expect.arrayContaining(['ship', 'sip']));
  });
});
