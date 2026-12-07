import { describe, expect, it } from 'vitest';
import { worldsForLevel } from '@phonix/content';
import { lettersGated, nodeStates } from './mapLogic';

const done = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { bestStars: 3 as const, attempts: 1, masteredOn: '2026-11-02' }]));
const LISTENING = ['w0-u01', 'w0-u02', 'w0-u03', 'w0-u04'];
const basic = worldsForLevel('basic');

describe('lettersGated: when World 1 waits for Listening Land', () => {
  it('only for a new Basic explorer with the listeningFirst flag who has played nothing else', () => {
    expect(lettersGated({ listeningFirst: true }, { unitResults: {} }, LISTENING)).toBe(true);
    expect(lettersGated({ listeningFirst: true }, { unitResults: done('w0-u01', 'w0-u02') }, LISTENING)).toBe(true);
  });
  it('profiles made before Listening Land (no flag) and explorers who skipped are never gated: nobody is sent back', () => {
    expect(lettersGated({}, { unitResults: {} }, LISTENING)).toBe(false);
    expect(lettersGated({ listeningFirst: false }, { unitResults: {} }, LISTENING)).toBe(false);
  });
  it('opens once Listening Land is finished, or any later lesson has been played', () => {
    expect(lettersGated({ listeningFirst: true }, { unitResults: done(...LISTENING) }, LISTENING)).toBe(false);
    expect(lettersGated({ listeningFirst: true }, { unitResults: done('w1-u01') }, LISTENING)).toBe(false);
  });
});

describe('nodeStates with Listening Land: the same mastery gate', () => {
  it('a Listening Land unit played once without a pass keeps the next one locked (practise)', () => {
    const s = nodeStates(basic, { 'w0-u01': { bestStars: 1, attempts: 1, masteredOn: null } }, true);
    expect(['w0-u01', 'w0-u02'].map((id) => s.get(id))).toEqual(['practise', 'locked']);
  });
  it('playing it a second time opens the next one', () => {
    const s = nodeStates(basic, { 'w0-u01': { bestStars: 1, attempts: 2, masteredOn: null } }, true);
    expect(['w0-u01', 'w0-u02'].map((id) => s.get(id))).toEqual(['done', 'next']);
  });
  it('a practise unit in Listening Land does not hold up the letters path', () => {
    const s = nodeStates(basic, { 'w0-u01': { bestStars: 1, attempts: 1, masteredOn: null } });
    expect(s.get('w1-u01')).toBe('next');
  });
});

describe('nodeStates with Listening Land', () => {
  it('a gated explorer has one thing to play, Rhyme time; World 1 and everything after is locked', () => {
    const s = nodeStates(basic, {}, true);
    expect(s.get('w0-u01')).toBe('next');
    expect(s.get('w0-u02')).toBe('locked');
    expect(s.get('w1-u01')).toBe('locked');
    expect([...s.values()].filter((v) => v === 'next')).toHaveLength(1);
  });
  it('Listening Land units unlock one after another', () => {
    const s = nodeStates(basic, done('w0-u01', 'w0-u02'), true);
    expect(['w0-u01', 'w0-u02', 'w0-u03', 'w0-u04'].map((id) => s.get(id))).toEqual(['done', 'done', 'next', 'locked']);
  });
  it('finishing it opens World 1', () => {
    expect(nodeStates(basic, done(...LISTENING), false).get('w1-u01')).toBe('next');
  });
  it('for an existing explorer World 1 stays the next lesson and Listening Land is optional ("open"), in order', () => {
    const fresh = nodeStates(basic, {});
    expect(fresh.get('w1-u01')).toBe('next');
    expect(fresh.get('w0-u01')).toBe('open');
    expect(fresh.get('w0-u02')).toBe('locked');
    const mid = nodeStates(basic, done('w1-u01', 'w1-u02', 'w0-u01'));
    expect(mid.get('w1-u03')).toBe('next');
    expect(mid.get('w0-u02')).toBe('open');
  });
  it('the Intermediate and Advanced paths are untouched', () => {
    expect(nodeStates(worldsForLevel('intermediate'), {}, true).get('w4-u01')).toBe('next');
    expect(nodeStates(worldsForLevel('advanced'), {}).get('w7-u01')).toBe('next');
  });
});
