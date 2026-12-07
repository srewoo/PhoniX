import { describe, expect, it } from 'vitest';
import { worldsForLevel } from '@phonix/content';
import { ATTEMPTS_TO_OPEN, nodeStates, opensTheWay } from './mapLogic';

describe('nodeStates', () => {
  const basic = worldsForLevel('basic');
  it('marks only the first unit as next when nothing is done', () => {
    const states = nodeStates(basic, {});
    expect(states.get('w1-u01')).toBe('next');
    expect(states.get('w1-u02')).toBe('locked');
  });
  it('moves next forward when the unit is mastered (80%+ on a check)', () => {
    const states = nodeStates(basic, { 'w1-u01': { bestStars: 3, attempts: 1, masteredOn: '2026-11-02' } });
    expect(states.get('w1-u01')).toBe('done');
    expect(states.get('w1-u02')).toBe('next');
  });
  it('a single not-yet-passed attempt (1 star) keeps the next unit locked and shows practise', () => {
    const states = nodeStates(basic, { 'w1-u01': { bestStars: 1, attempts: 1, masteredOn: null } });
    expect(states.get('w1-u01')).toBe('practise');
    expect(states.get('w1-u02')).toBe('locked');
    expect([...states.values()].filter((v) => v === 'next')).toHaveLength(0);
  });
  it('a second play opens the way even without a pass, so nobody gets stuck', () => {
    const states = nodeStates(basic, { 'w1-u01': { bestStars: 1, attempts: 2, masteredOn: null } });
    expect(states.get('w1-u01')).toBe('done');
    expect(states.get('w1-u02')).toBe('next');
  });
  it('a mastered unit stays open even if a later redo was low (masteredOn is kept)', () => {
    const states = nodeStates(basic, { 'w1-u01': { bestStars: 3, attempts: 1, masteredOn: '2026-11-02' } });
    expect(states.get('w1-u01')).toBe('done');
  });
  it('the way stays shut behind a practise unit all the way down the path', () => {
    const states = nodeStates(basic, { 'w1-u01': { bestStars: 1, attempts: 1, masteredOn: null } });
    expect(['w1-u02', 'w1-u03'].map((id) => states.get(id))).toEqual(['locked', 'locked']);
  });
});

describe('opensTheWay', () => {
  it('needs mastery or ATTEMPTS_TO_OPEN plays', () => {
    expect(opensTheWay({ bestStars: 1, attempts: 1, masteredOn: null })).toBe(false);
    expect(opensTheWay({ bestStars: 1, attempts: ATTEMPTS_TO_OPEN, masteredOn: null })).toBe(true);
    expect(opensTheWay({ bestStars: 3, attempts: 1, masteredOn: '2026-11-02' })).toBe(true);
  });
});
