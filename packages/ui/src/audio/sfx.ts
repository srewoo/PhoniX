import type { SfxName } from './types';

/** Soft synthesized chimes. No buzzer: "gentle" is a low, quiet single note. */
const NOTES: Record<SfxName, readonly number[]> = {
  tap: [660],
  right: [784, 1047],
  gentle: [392],
  done: [523, 659, 784, 1047],
};

export function playSfx(ctx: BaseAudioContext, out: AudioNode, name: SfxName): void {
  NOTES[name].forEach((freq, i) => {
    const start = ctx.currentTime + i * 0.12;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(name === 'gentle' ? 0.12 : 0.25, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + (name === 'tap' ? 0.08 : 0.6));
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + 0.7);
  });
}
