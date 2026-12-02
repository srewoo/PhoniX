import { afterEach, describe, expect, it, vi } from 'vitest';
import { join } from 'node:path';
import { act, fireEvent, screen } from '@testing-library/react';
import { graphemeAudioKey, type LessonState, type Level } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { renderApp } from '../test/harness';
import { PASS_PAUSE_MS, READ_MS, reshuffle, SOUND_GAP_MS } from './speedRun';

const SOUNDS = ['s', 'a', 't'];
const key = (id: string) => graphemeAudioKey(GRAPHEMES.get(id)!);
const lesson = (speed: readonly string[] = SOUNDS): LessonState =>
  ({ unitId: 'w1-u01', step: 'speed', speed, warmup: [], meaning: [], check: [], log: [], startedAt: 1_000 });

async function atSpeed(level: Level = 'intermediate') {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  fireEvent.click(await screen.findByRole('button', { name: /ava/i }));
  await vi.waitFor(() => expect(app.store.getState().profile).not.toBeNull());
  vi.useFakeTimers(); // after the app is up: testing-library waits do not cope with fake timers
  act(() => app.store.setState({ lesson: lesson(), screen: { name: 'lesson' } }));
  return app;
}
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const soundsPlayed = (played: readonly string[]) => played.filter((k) => k.startsWith('phoneme.'));

afterEach(() => { vi.useRealTimers(); });

describe('speed sounds step', () => {
  it('says the instruction once, then shows each sound, waits, plays it, and carries on automatically', async () => {
    const { audio, store } = await atSpeed();
    await tick(0);
    expect(audio.played).toEqual(['instruction.speed']);
    expect(screen.getByRole('status')).toHaveTextContent(/your turn/i);
    expect(screen.getByRole('region', { name: 'Speed sounds' })).toHaveTextContent('s');
    await tick(PASS_PAUSE_MS[0] - 1);
    expect(soundsPlayed(audio.played)).toEqual([]);
    await tick(1);
    expect(soundsPlayed(audio.played)).toEqual([key('s')]);
    expect(screen.getByRole('status')).toHaveTextContent(/listen/i);
    await tick(SOUND_GAP_MS);
    expect(screen.getByRole('region', { name: 'Speed sounds' })).toHaveTextContent('a');
    await tick(2 * (PASS_PAUSE_MS[0] + SOUND_GAP_MS));
    expect(soundsPlayed(audio.played)).toEqual(SOUNDS.map(key));
    expect(store.getState().lesson?.step).toBe('speed');
  });

  it('says "Faster!" between the passes, reshuffles the same sounds, and uses the shorter pause', async () => {
    const { audio, store } = await atSpeed();
    const play = audio.play.bind(audio);
    // A real clip takes a moment to say, so "Faster!" stays up that long.
    audio.play = async (k) => { const r = await play(k); if (k === 'instruction.speed-faster') await new Promise((done) => setTimeout(done, 500)); return r; };
    await tick(0);
    await tick(3 * (PASS_PAUSE_MS[0] + SOUND_GAP_MS));
    expect(audio.played.at(-1)).toBe('instruction.speed-faster');
    expect(screen.getByRole('status')).toHaveTextContent('Faster!');
    await tick(500);
    const before = soundsPlayed(audio.played).length;
    await tick(PASS_PAUSE_MS[1] - 1);
    expect(soundsPlayed(audio.played)).toHaveLength(before);
    await tick(1);
    expect(soundsPlayed(audio.played)).toHaveLength(before + 1);
    await tick(3 * (PASS_PAUSE_MS[1] + SOUND_GAP_MS));
    const second = soundsPlayed(audio.played).slice(3);
    expect([...second].sort()).toEqual(SOUNDS.map(key).sort());
    expect(second).not.toEqual(SOUNDS.map(key));
    // Finished: on to the next step by itself.
    expect(store.getState().lesson?.step).toBe('meet');
  });

  it('fits in about 45 seconds for the biggest set, allowing about 0.8 s per sound', () => {
    const per = (pause: number) => pause + SOUND_GAP_MS + 800;
    expect(8 * per(PASS_PAUSE_MS[0]) + 8 * per(PASS_PAUSE_MS[1]) + 2 * 2500).toBeLessThanOrEqual(50_000);
  });

  it('plays the sound early when "Hear it" is tapped in the pause, and only then', async () => {
    const { audio } = await atSpeed();
    await tick(0);
    const hear = screen.getByRole('button', { name: 'Hear it' });
    expect(hear).toBeEnabled();
    fireEvent.click(hear);
    await tick(0);
    expect(soundsPlayed(audio.played)).toEqual([key('s')]);
    expect(hear).toBeDisabled(); // while it is being played
    await tick(SOUND_GAP_MS);
    expect(screen.getByRole('region', { name: 'Speed sounds' })).toHaveTextContent('a');
    expect(hear).toBeEnabled();
  });

  it('Skip ends the step at once and nothing more plays', async () => {
    const { audio, store } = await atSpeed();
    await tick(0);
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await tick(0);
    expect(store.getState().lesson?.step).toBe('meet');
    const count = audio.played.length;
    await tick(10_000);
    expect(audio.played).toHaveLength(count);
  });

  it('leaving the lesson stops the drill', async () => {
    const { audio, store } = await atSpeed();
    await tick(0);
    act(() => store.getState().leaveLesson());
    const count = audio.played.length;
    await tick(10_000);
    expect(audio.played).toHaveLength(count);
  });

  it('is not scored: no answers are logged, from start to finish or by skipping', async () => {
    const { store, audio } = await atSpeed();
    await tick(0);
    await tick(60_000);
    expect(store.getState().lesson?.log).toEqual([]);
    expect(store.getState().lesson?.step).toBe('meet');
    expect(audio.sfxPlayed).toEqual([]);
  });

  it('Basic: spoken instruction, icons on the buttons, no written instruction', async () => {
    const { audio } = await atSpeed('basic');
    await tick(0);
    expect(audio.played[0]).toBe('instruction.speed');
    expect(screen.queryByText(/say each sound before i do/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Skip' }).querySelector('.speak__icon')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Hear it' }).querySelector('.speak__icon')).not.toBeNull();
  });

  it('Intermediate: spoken and written instruction', async () => {
    await atSpeed('intermediate');
    await tick(0);
    expect(screen.getByText(/say each sound before i do/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Skip' }).querySelector('.speak__icon')).toBeNull();
  });

  it('Advanced: still runs, the instruction is written and not spoken, the sounds are still played', async () => {
    const { audio } = await atSpeed('advanced');
    await tick(0);
    expect(screen.getByText(/say each sound before i do/i)).toBeInTheDocument();
    expect(audio.played).toEqual([]);
    await tick(READ_MS + PASS_PAUSE_MS[0]);
    expect(audio.played).toEqual([key('s')]);
  });

  it('shows it as the first of the lesson steps, and not at all for a lesson without sounds', async () => {
    const app = await atSpeed();
    expect(screen.getByLabelText(/step 1 of 5/i)).toBeInTheDocument(); // speed, meet, two games, check (no warm-up to count)
    act(() => app.store.setState({ lesson: { ...lesson([]), step: 'meet' } }));
    await tick(0);
    expect(screen.getByLabelText(/step 1 of 4/i)).toBeInTheDocument(); // no speed, no warm-up: the meet card is the first step
  });
});

describe('reshuffle', () => {
  it('keeps the same sounds in a different order, for any seed', () => {
    for (let seed = 0; seed < 20; seed++) {
      const out = reshuffle(['a', 'b', 'c'], seed);
      expect([...out].sort()).toEqual(['a', 'b', 'c']);
      expect(out).not.toEqual(['a', 'b', 'c']);
    }
    expect(reshuffle(['a'], 1)).toEqual(['a']);
  });
});

// Reduced motion is asserted on real computed styles in e2e (apps/web/e2e/teaching.spec.ts): jsdom does not load the CSS.
