import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Level } from '@phonix/core';
import { INSTRUCTIONS } from '@phonix/content';
import { FakeAudio } from '../audio/fakes';
import { GameShell } from './GameShell';

const KEY = 'instruction.sound-pop';
const TEXT = INSTRUCTIONS[KEY]!;
const flush = async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); };
const shell = (audio: FakeAudio, level: Level, prompt?: string) => (
  <GameShell instructionKey={KEY} index={0} total={1} feedback="idle" audio={audio} prompt={prompt} level={level}>x</GameShell>
);

describe('GameShell age adaptation (spec section 3)', () => {
  it('Basic is audio-first: plays the instruction and shows no written text', async () => {
    const audio = new FakeAudio();
    render(shell(audio, 'basic', 'p1'));
    await flush();
    expect(audio.played).toEqual([KEY, 'p1']);
    expect(screen.queryByText(TEXT)).toBeNull();
  });
  it('Intermediate gets the spoken and the written instruction', async () => {
    const audio = new FakeAudio();
    render(shell(audio, 'intermediate', 'p1'));
    await flush();
    expect(audio.played).toEqual([KEY, 'p1']);
    expect(screen.getByText(TEXT)).toBeInTheDocument();
  });
  it('Advanced shows the written instruction and only speaks it on tap', async () => {
    const audio = new FakeAudio();
    render(shell(audio, 'advanced', 'p1'));
    await flush();
    expect(audio.played).toEqual(['p1']);
    expect(screen.getByText(TEXT)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /hear what to do/i }));
    expect(audio.played).toEqual(['p1', KEY]);
  });
  it('does not play the prompt over a sound the child asked for when the instruction is interrupted (M4)', async () => {
    const audio = new FakeAudio();
    audio.interrupted.add(KEY);
    render(shell(audio, 'basic', 'p1'));
    await flush();
    expect(audio.played).toEqual([KEY]);
  });
});
