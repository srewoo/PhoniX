import { INSTRUCTIONS } from '@phonix/content';
import type { AudioPort, PlayResult, SfxName } from '../audio/types';

/** What the owl guide in the lesson header reacts to. */
export type GuideEvent =
  | { readonly kind: 'say'; readonly key: string; readonly done: Promise<unknown> }
  | { readonly kind: 'mood'; readonly mood: 'right' | 'wrong' };

type Listener = (e: GuideEvent) => void;
const listeners = new Set<Listener>();

export const guideBus = {
  emit(e: GuideEvent): void { for (const l of [...listeners]) l(e); },
  subscribe(l: Listener): () => void { listeners.add(l); return () => { listeners.delete(l); }; },
};

/** A spoken instruction (not a button label, which says a word or two when focused) that has text to show in the bubble. */
export function isGuideLine(key: string): boolean {
  return key.startsWith('instruction.') && !key.startsWith('instruction.label-') && INSTRUCTIONS[key] !== undefined;
}

/**
 * The audio port with the owl listening in: an instruction that plays tells the guide to show it, and the feedback chimes tell
 * it whether the answer was right ('right', 'done') or a gentle "try again" ('gentle'). It changes nothing about the audio itself.
 */
export function guided(audio: AudioPort): AudioPort {
  return {
    preload: (keys) => audio.preload(keys),
    play(key: string): Promise<PlayResult> {
      const played = audio.play(key);
      if (isGuideLine(key)) guideBus.emit({ kind: 'say', key, done: played });
      return played;
    },
    stopVoice: () => audio.stopVoice(),
    sfx(name: SfxName): void {
      audio.sfx(name);
      if (name === 'right' || name === 'done') guideBus.emit({ kind: 'mood', mood: 'right' });
      else if (name === 'gentle') guideBus.emit({ kind: 'mood', mood: 'wrong' });
    },
    startMusic: (w) => audio.startMusic(w),
    stopMusic: () => audio.stopMusic(),
    setVolumes: (v) => audio.setVolumes(v),
    setAccent: (a) => audio.setAccent(a),
  };
}
