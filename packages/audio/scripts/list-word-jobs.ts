/// <reference types="node" />
import { wordAudioKey } from '@phonix/core';
import { PHONEMES, WORLDS } from '@phonix/content';

/**
 * Prints every word clip as JSON lines {key, text, world, nonsense}, in curriculum order (first world
 * the word appears in), so a limited character budget is spent on early levels first.
 * Used by generate-elevenlabs.py.
 */
const seen = new Map<string, { key: string; text: string; world: number; nonsense: boolean }>();
const add = (text: string, world: number, nonsense = false): void => {
  const key = wordAudioKey(text);
  if (!seen.has(key)) seen.set(key, { key, text, world, nonsense });
};
WORLDS.forEach((world, i) => {
  for (const unit of world.units) {
    [...unit.words, ...(unit.uk?.words ?? [])].forEach((w) => {
      add(w.text, i + 1);
      if (w.from) add(w.from, i + 1);
    });
    unit.nonsense.forEach((w) => add(w.text, i + 1, true));
    unit.heartWords.forEach((h) => add(h, i + 1));
  }
});
PHONEMES.forEach((p) => add(p.example, WORLDS.length + 1)); // example words not taught in any unit go last
for (const job of seen.values()) console.log(JSON.stringify(job));
