import { describe, expect, it } from 'vitest';
import { worldsForLevel } from '@phonix/content';
import { nodeStates } from './mapLogic';

describe('nodeStates', () => {
  const basic = worldsForLevel('basic');
  it('marks only the first unit as next when nothing is done', () => {
    const states = nodeStates(basic, {});
    expect(states.get('w1-u01')).toBe('next');
    expect(states.get('w1-u02')).toBe('locked');
  });
  it('moves next forward as units get results', () => {
    const states = nodeStates(basic, { 'w1-u01': { bestStars: 2, attempts: 1, masteredOn: null } });
    expect(states.get('w1-u01')).toBe('done');
    expect(states.get('w1-u02')).toBe('next');
  });
});
