import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { FakeAudio } from '../audio/fakes';
import { GameShell } from './GameShell';

const shell = (audio: FakeAudio, prompt?: string) => (
  <GameShell instructionKey="instruction.x" index={0} total={1} feedback="idle" audio={audio} prompt={prompt}>x</GameShell>
);

describe('GameShell audio', () => {
  it('plays the instruction then the prompt, and the new prompt on change', async () => {
    const audio = new FakeAudio();
    const { rerender } = render(shell(audio, 'p1'));
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    expect(audio.played).toEqual(['instruction.x', 'p1']);
    rerender(shell(audio, 'p2'));
    await Promise.resolve(); await Promise.resolve();
    expect(audio.played).toEqual(['instruction.x', 'p1', 'p2']);
  });
  it('plays only the instruction when there is no prompt', async () => {
    const audio = new FakeAudio();
    render(shell(audio));
    await Promise.resolve(); await Promise.resolve();
    expect(audio.played).toEqual(['instruction.x']);
  });
});
