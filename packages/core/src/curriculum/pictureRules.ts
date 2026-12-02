import type { World } from '../model/schema';

/** Weapon-like pictures never appear in a children's app, whatever word they stand for. */
const BANNED_PICTURES: ReadonlySet<string> = new Set(['🪓', '⛏️', '⛏', '🔪', '🗡️', '🗡', '⚔️', '🔫', '🏹', '💣', '🧨']);

/**
 * A picture must name one word: within a world, one emoji never stands for two different words (the review found
 * 🥫 used for both "can" and "tin"), and weapon-like emoji are banned.
 */
export function checkPictures(world: World): string[] {
  const errors: string[] = [];
  const owner = new Map<string, string>();
  for (const unit of world.units) {
    for (const word of [...unit.words, ...(unit.uk?.words ?? [])]) {
      const pic = word.picture;
      if (!pic) continue;
      if (BANNED_PICTURES.has(pic)) errors.push(`${unit.id}: word "${word.text}" uses a weapon-like picture ${pic}`);
      const first = owner.get(pic);
      if (first && first !== word.text) errors.push(`${world.slug}: picture ${pic} is used for both "${first}" and "${word.text}"`);
      else owner.set(pic, word.text);
    }
  }
  return errors;
}
