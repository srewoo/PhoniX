import type { Grapheme } from '@phonix/core';

/**
 * "How to say it" tips for sounds children mix up, one per phoneme (so every grapheme of that sound gets it, e.g. c, k, ck).
 * Written as physical cues a child can feel: a hand on the throat for buzz / no buzz, the lips, the tongue, the mouth shape.
 * The stop sounds (p b t d k g) also say "no uh". One or two short sentences; they are spoken (instruction audio) and shown.
 */
export interface SoundTip {
  readonly phoneme: string;
  readonly text: string;
}

export const SOUND_TIPS: readonly SoundTip[] = [
  // Voiceless / voiced pairs: hand on the throat, buzz or no buzz.
  { phoneme: 's', text: 'Hand on your throat. Hiss like a snake: no buzz.' },
  { phoneme: 'z', text: 'Hand on your throat. Buzz like a bee.' },
  { phoneme: 'f', text: 'Top teeth touch your bottom lip. Blow, with no buzz.' },
  { phoneme: 'v', text: 'Top teeth touch your bottom lip. Now buzz.' },
  { phoneme: 'th', text: 'Poke your tongue out a little and blow. Hand on your throat: no buzz.' },
  { phoneme: 'dh', text: 'Poke your tongue out a little and hum. Hand on your throat: buzz.' },
  { phoneme: 'ch', text: 'Press your tongue up, then let out a puff of air. Your throat stays quiet.' },
  { phoneme: 'j', text: 'Start like the sound in chip, then add a buzz. Hand on your throat.' },
  { phoneme: 'sh', text: 'Round your lips and hush, like a whisper. No buzz.' },
  // Stop sounds: short and sharp, no "uh" on the end.
  { phoneme: 'p', text: 'Pop your lips, quick and quiet. Do not add uh.' },
  { phoneme: 'b', text: 'Pop your lips, quick, with a buzz. Do not add uh.' },
  { phoneme: 't', text: 'Tap your tongue behind your top teeth. Quick and quiet, no uh.' },
  { phoneme: 'd', text: 'Tap your tongue behind your top teeth. Add a buzz, but no uh.' },
  { phoneme: 'k', text: 'Lift the back of your tongue, then pop. Quick and quiet, no uh.' },
  { phoneme: 'g', text: 'Lift the back of your tongue, then pop. Add a buzz, but no uh.' },
  // Mouth shape: m and n, then the short vowels.
  { phoneme: 'm', text: 'Close your lips and hum. Feel them tickle.' },
  { phoneme: 'n', text: 'Keep your lips open, tongue up behind your top teeth. Hum through your nose.' },
  { phoneme: 'ae', text: 'Open your mouth wide and drop your jaw.' },
  { phoneme: 'eh', text: 'Open your mouth a little and smile a tiny bit.' },
  { phoneme: 'ih', text: 'Smile a small smile and keep the sound short.' },
  { phoneme: 'o', text: 'Open your mouth and keep your tongue low and back, like a yawn. Say it short.' },
  { phoneme: 'uh', text: 'Relax your mouth and let your jaw drop a little. Keep it short and lazy.' },
];

export const tipKey = (phoneme: string): string => `instruction.tip-${phoneme}`;

/** The tips as instruction entries (key `instruction.tip-<phoneme>`), so the audio pipeline speaks them. */
export const TIP_INSTRUCTIONS: Readonly<Record<string, string>> =
  Object.fromEntries(SOUND_TIPS.map((t) => [tipKey(t.phoneme), t.text]));

const BY_PHONEME: ReadonlyMap<string, SoundTip> = new Map(SOUND_TIPS.map((t) => [t.phoneme, t]));

/**
 * One tip per card of a unit's focus, in focus order. A sound that has been shown already in this unit (ck after c and k,
 * ff after f) gets none, so a card with several spellings of one sound does not repeat the same tip.
 */
export function tipsForFocus(focus: readonly (Grapheme | undefined)[]): (SoundTip | undefined)[] {
  const shown = new Set<string>();
  return focus.map((g) => {
    const tip = g?.phoneme ? BY_PHONEME.get(g.phoneme) : undefined;
    if (!tip || shown.has(tip.phoneme)) return undefined;
    shown.add(tip.phoneme);
    return tip;
  });
}
