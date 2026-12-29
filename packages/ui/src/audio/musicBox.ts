import { createRng } from '@phonix/core';

/** Pentatonic scales (Hz), one mood per world. Slow tempo, soft sine tones. */
const SCALES: Record<number, readonly number[]> = {
  0: [233.1, 261.6, 311.1, 349.2, 392.0, 466.2],
  1: [261.6, 293.7, 329.6, 392.0, 440.0, 523.3], 2: [293.7, 329.6, 370.0, 440.0, 493.9, 587.3],
  3: [246.9, 277.2, 311.1, 370.0, 415.3, 493.9], 4: [329.6, 370.0, 415.3, 493.9, 554.4, 659.3],
  5: [220.0, 246.9, 277.2, 329.6, 370.0, 440.0], 6: [349.2, 392.0, 440.0, 523.3, 587.3, 698.5],
  7: [196.0, 220.0, 246.9, 293.7, 329.6, 392.0], 8: [261.6, 329.6, 392.0, 440.0, 523.3, 659.3],
  9: [220.0, 261.6, 293.7, 329.6, 392.0, 440.0],
};

export function createMusicBox(ctx: BaseAudioContext, out: AudioNode, worldId: number) {
  const scale = SCALES[worldId] ?? (SCALES[1] as readonly number[]);
  const rng = createRng(worldId * 7919);
  let timer: ReturnType<typeof setTimeout> | null = null;
  let step = rng.int(scale.length);

  const note = () => {
    step = Math.max(0, Math.min(scale.length - 1, step + rng.pick([-2, -1, 1, 2])));
    const start = ctx.currentTime + 0.05;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = scale[step] as number;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.2);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + 2.3);
    timer = setTimeout(note, 900 + rng.int(700));
  };

  return {
    start() { if (!timer) note(); },
    stop() { if (timer) clearTimeout(timer); timer = null; },
  };
}
