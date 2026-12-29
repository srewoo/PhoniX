import { describe, expect, it } from 'vitest';
import { batches, clipCache, routeFor, shellCache, staleCaches } from './swCache';

const SCOPE = 'https://phonix.example/app/';
const get = (url: string, mode = 'cors', method = 'GET') => ({ url, mode, method });

describe('routeFor', () => {
  it('sorts requests into pages, media and app files', () => {
    expect(routeFor(get(SCOPE, 'navigate'), SCOPE)).toBe('page');
    expect(routeFor(get(`${SCOPE}audio/us/word.cat.m4a`), SCOPE)).toBe('media');
    expect(routeFor(get(`${SCOPE}pictures/1f431.png`), SCOPE)).toBe('media');
    expect(routeFor(get(`${SCOPE}assets/index-1.js`), SCOPE)).toBe('shell');
  });
  it('never touches other sites or writes', () => {
    expect(routeFor(get('https://elsewhere.example/x.js'), SCOPE)).toBe('ignore');
    expect(routeFor(get(SCOPE, 'navigate', 'POST'), SCOPE)).toBe('ignore');
  });
});

describe('caches', () => {
  it('drops only older PhoniX caches', () => {
    const keep = [shellCache('2'), clipCache('b')];
    expect(staleCaches([...keep, shellCache('1'), clipCache('a'), 'another-app'], keep)).toEqual([shellCache('1'), clipCache('a')]);
  });
  it('batches cover every item once', () => {
    expect(batches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(batches([], 2)).toEqual([]);
  });
});
