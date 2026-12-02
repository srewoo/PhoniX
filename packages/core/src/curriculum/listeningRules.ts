import type { Unit, Word } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import { beatCount } from './listening';

const GAME_FOR_KIND = { rhyme: 'rhyme-time', beats: 'clap-beats', blend: 'sound-talk', spy: 'i-spy' } as const;

/** Every Listening Land word is heard and seen as a picture, never read: it needs a picture. */
function checkWordsPictured(unit: Unit): string[] {
  const errors = unit.words.filter((w) => !w.picture).map((w) => `${unit.id}: word "${w.text}" needs a picture (nothing is read in Listening Land)`);
  const seen = new Set<string>();
  for (const w of unit.words) {
    if (seen.has(w.text)) errors.push(`${unit.id}: word "${w.text}" is listed twice`);
    seen.add(w.text);
  }
  return errors;
}

function checkRhymes(unit: Unit): string[] {
  const groups = unit.listen?.rhymes ?? [];
  const texts = new Set(unit.words.map((w) => w.text));
  const errors: string[] = [];
  if (groups.length < 6) errors.push(`${unit.id}: rhyme unit needs at least 6 rhyme groups`);
  const owner = new Map<string, number>();
  groups.forEach((group, i) => group.forEach((text) => {
    if (!texts.has(text)) errors.push(`${unit.id}: rhyme word "${text}" is not one of the unit's words`);
    if (owner.has(text)) errors.push(`${unit.id}: rhyme word "${text}" is in two groups`);
    owner.set(text, i);
  }));
  for (const w of unit.words) if (!owner.has(w.text)) errors.push(`${unit.id}: word "${w.text}" is in no rhyme group`);
  return errors;
}

function checkBeats(unit: Unit): string[] {
  const errors: string[] = [];
  for (const w of unit.words) {
    const n = beatCount(w);
    if (n === undefined) errors.push(`${unit.id}: word "${w.text}" has no beat count`);
    else if (w.syllables && w.beats !== undefined && w.beats !== w.syllables.length) errors.push(`${unit.id}: word "${w.text}" beats ${w.beats} disagrees with its syllables`);
    else if (n > 3) errors.push(`${unit.id}: word "${w.text}" has more than 3 beats`);
  }
  for (const n of [1, 2, 3]) {
    if (unit.words.filter((w) => beatCount(w) === n).length < 3) errors.push(`${unit.id}: needs at least 3 words with ${n} beat(s)`);
  }
  return errors;
}

const isCvc = (w: Word, catalog: GraphemeCatalog): boolean => {
  const kinds = w.graphemes.map((id) => catalog.get(id)?.kind);
  return kinds.length === 3 && kinds[0] === 'consonant' && kinds[1] === 'vowel' && kinds[2] === 'consonant';
};

function checkBlend(unit: Unit, catalog: GraphemeCatalog): string[] {
  const errors = unit.words.filter((w) => !isCvc(w, catalog)).map((w) => `${unit.id}: sound talk word "${w.text}" must be 3 sounds (consonant, vowel, consonant)`);
  if (unit.words.length < 8) errors.push(`${unit.id}: sound talk needs at least 8 words`);
  return errors;
}

function checkSpy(unit: Unit, catalog: GraphemeCatalog): string[] {
  const sounds = unit.listen?.sounds ?? [];
  const errors = sounds.filter((id) => catalog.get(id)?.kind !== 'consonant').map((id) => `${unit.id}: I spy sound "${id}" must be a consonant grapheme`);
  if (sounds.length < 3) errors.push(`${unit.id}: I spy needs at least 3 sounds`);
  if (unit.words.length < 12) errors.push(`${unit.id}: I spy needs at least 12 pictured words`);
  return errors;
}

/** The extra rules of a Listening Land (world 0) unit; null for units of other worlds, which must not carry `listen`. */
export function checkListeningUnit(unit: Unit, isListeningWorld: boolean, catalog: GraphemeCatalog): string[] {
  if (!isListeningWorld) return unit.listen ? [`${unit.id}: only world 0 units may have "listen"`] : [];
  const listen = unit.listen;
  if (!listen) return [`${unit.id}: a Listening Land unit needs "listen"`];
  const errors = checkWordsPictured(unit);
  if (unit.focus.length > 0) errors.push(`${unit.id}: Listening Land teaches no graphemes, so focus must be empty`);
  if (unit.heartWords.length > 0 || unit.sentences.length > 0) errors.push(`${unit.id}: Listening Land has no heart words or sentences`);
  if (unit.games[0] !== GAME_FOR_KIND[listen.kind] || unit.games[1] !== unit.games[0]) errors.push(`${unit.id}: games must be ["${GAME_FOR_KIND[listen.kind]}", "${GAME_FOR_KIND[listen.kind]}"]`);
  const kindErrors = {
    rhyme: () => checkRhymes(unit), beats: () => checkBeats(unit), blend: () => checkBlend(unit, catalog), spy: () => checkSpy(unit, catalog),
  }[listen.kind]();
  return [...errors, ...kindErrors];
}
