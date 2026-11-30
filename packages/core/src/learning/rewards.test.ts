import { describe, expect, it } from 'vitest';
import { earnedBadges, starsFor, unlockedOwlItems, OWL_ITEMS } from './rewards';

describe('rewards', () => {
  it('maps check scores to stars', () => {
    expect(starsFor(5, 5)).toBe(3);
    expect(starsFor(4, 5)).toBe(3);
    expect(starsFor(3, 5)).toBe(2);
    expect(starsFor(1, 5)).toBe(1);
    expect(starsFor(0, 0)).toBe(1);
  });
  it('unlocks owl items by total stars, in order', () => {
    expect(unlockedOwlItems(0)).toEqual([]);
    expect(unlockedOwlItems(1_000)).toEqual(OWL_ITEMS.map((i) => i.id));
  });
  it('awards badges from milestones', () => {
    expect(earnedBadges({ worldsCompleted: 1, bestRun: 7, wordsRead: 50, gamesPlayed: 10, totalGames: 10 }))
      .toEqual(['first-world', 'garden-7', 'words-50', 'all-games']);
    expect(earnedBadges({ worldsCompleted: 0, bestRun: 6, wordsRead: 49, gamesPlayed: 9, totalGames: 10 })).toEqual([]);
  });
  it('does not award all-games when there are no games', () => {
    expect(earnedBadges({ worldsCompleted: 0, bestRun: 0, wordsRead: 0, gamesPlayed: 0, totalGames: 0 })).toEqual([]);
  });
});
