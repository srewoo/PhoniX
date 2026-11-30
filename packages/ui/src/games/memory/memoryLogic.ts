import { createRng, type ProfileProgress, type Word } from '@phonix/core';
import { allUnits } from '@phonix/content';

export interface Card { readonly id: number; readonly pair: number; readonly face: 'word' | 'picture'; readonly label: string; readonly word: string }
export interface MemoryState {
  readonly cards: readonly Card[];
  readonly flipped: readonly number[];
  readonly matched: Readonly<Record<number, number>>;
  readonly players: 1 | 2;
  readonly turn: 0 | 1;
  readonly scores: readonly [number, number];
}

/** Words with a picture, from units the child has a result for. */
export function memoryWords(progress: ProfileProgress): Word[] {
  return allUnits().filter((r) => progress.unitResults[r.unit.id]).flatMap((r) => r.unit.words.filter((w) => w.picture));
}

/** One word per text and per picture, so no two picture cards look identical. */
export function uniqueWords(words: readonly Word[]): Word[] {
  const texts = new Set<string>();
  const pictures = new Set<string>();
  const out: Word[] = [];
  for (const w of words) {
    if (!w.picture || texts.has(w.text) || pictures.has(w.picture)) continue;
    texts.add(w.text);
    pictures.add(w.picture);
    out.push(w);
  }
  return out;
}

export function uniqueWordCount(words: readonly Word[]): number {
  return uniqueWords(words).length;
}

export function newBoard(words: readonly Word[], players: 1 | 2, seed: number, pairs = 6): MemoryState {
  const rng = createRng(seed);
  const chosen = rng.shuffle(uniqueWords(words)).slice(0, pairs);
  const cards = rng.shuffle(chosen.flatMap((w, pair) => [
    { pair, face: 'word' as const, label: w.text, word: w.text },
    { pair, face: 'picture' as const, label: w.picture as string, word: w.text },
  ])).map((c, id) => ({ ...c, id }));
  return { cards, flipped: [], matched: {}, players, turn: 0, scores: [0, 0] };
}

export function flip(state: MemoryState, cardId: number): MemoryState {
  if (!state.cards[cardId] || state.flipped.length >= 2 || state.flipped.includes(cardId) || state.matched[cardId] !== undefined) return state;
  const flipped = [...state.flipped, cardId];
  if (flipped.length < 2) return { ...state, flipped };
  const [a, b] = flipped.map((id) => state.cards[id] as Card) as [Card, Card];
  if (a.pair !== b.pair) return { ...state, flipped };
  const scores: [number, number] = [state.scores[0], state.scores[1]];
  scores[state.turn] += 1;
  return { ...state, flipped: [], scores, matched: { ...state.matched, [a.id]: state.turn, [b.id]: state.turn } };
}

export function settle(state: MemoryState): MemoryState {
  if (state.flipped.length < 2) return state;
  const turn = state.players === 2 ? ((1 - state.turn) as 0 | 1) : state.turn;
  return { ...state, flipped: [], turn };
}

export const isFinished = (state: MemoryState): boolean => state.cards.length > 0 && Object.keys(state.matched).length === state.cards.length;
