export function starsFor(correct: number, total: number): 1 | 2 | 3 {
  if (total <= 0) return 1;
  const ratio = correct / total;
  if (ratio >= 0.8) return 3;
  if (ratio >= 0.6) return 2;
  return 1;
}

export const OWL_ITEMS: readonly { readonly id: string; readonly label: string; readonly starsNeeded: number }[] = [
  { id: 'scarf-mint', label: 'Mint scarf', starsNeeded: 6 },
  { id: 'hat-acorn', label: 'Acorn hat', starsNeeded: 15 },
  { id: 'glasses-round', label: 'Round glasses', starsNeeded: 30 },
  { id: 'perch-branch', label: 'Cosy branch', starsNeeded: 50 },
  { id: 'bow-peach', label: 'Peach bow', starsNeeded: 75 },
  { id: 'cape-butter', label: 'Butter cape', starsNeeded: 105 },
  { id: 'lantern', label: 'Little lantern', starsNeeded: 140 },
  { id: 'crown-leaf', label: 'Leaf crown', starsNeeded: 180 },
];

export const unlockedOwlItems = (totalStars: number): string[] =>
  OWL_ITEMS.filter((item) => totalStars >= item.starsNeeded).map((item) => item.id);

export type BadgeId = 'first-world' | 'garden-7' | 'words-50' | 'all-games';

export const BADGES: readonly { readonly id: BadgeId; readonly label: string }[] = [
  { id: 'first-world', label: 'Finished a whole world' },
  { id: 'garden-7', label: 'Seven garden days' },
  { id: 'words-50', label: 'Read 50 words' },
  { id: 'all-games', label: 'Tried every game' },
];

export interface BadgeInput {
  readonly worldsCompleted: number;
  readonly bestRun: number;
  readonly wordsRead: number;
  readonly gamesPlayed: number;
  readonly totalGames: number;
}

export function earnedBadges(input: BadgeInput): BadgeId[] {
  const earned: BadgeId[] = [];
  if (input.worldsCompleted >= 1) earned.push('first-world');
  if (input.bestRun >= 7) earned.push('garden-7');
  if (input.wordsRead >= 50) earned.push('words-50');
  if (input.totalGames > 0 && input.gamesPlayed >= input.totalGames) earned.push('all-games');
  return earned;
}
