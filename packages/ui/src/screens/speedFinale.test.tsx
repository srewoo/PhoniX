import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { graphemeAudioKey, type LessonState, type Level } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { lessonAudioKeys } from '../state/lessonAudio';
import { renderApp } from '../test/harness';
import { buildFinaleRounds, FINALE_HOLD_MS, FINALE_LOOK_MS } from './finaleRounds';
import { PASS_PAUSE_MS, READ_MS, SOUND_GAP_MS } from './speedRun';

const SOUNDS = ['s', 'a', 't', 'p'];
const SEED = 1_000;
const key = (id: string) => graphemeAudioKey(GRAPHEMES.get(id)!);
const lesson = (speed: readonly string[] = SOUNDS): LessonState =>
  ({ unitId: 'w1-u01', step: 'speed', speed, warmup: [], meaning: [], check: [], log: [], startedAt: SEED });
const DRILL_MS = (n: number) => n * (PASS_PAUSE_MS[0] + SOUND_GAP_MS) + n * (PASS_PAUSE_MS[1] + SOUND_GAP_MS);

async function atFinale(level: Level = 'intermediate', speed: readonly string[] = SOUNDS) {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  fireEvent.click(await screen.findByRole('button', { name: /ava/i }));
  await vi.waitFor(() => expect(app.store.getState().profile).not.toBeNull());
  vi.useFakeTimers();
  act(() => app.store.setState({ lesson: lesson(speed), screen: { name: 'lesson' } }));
  await tick(0);
  await tick(DRILL_MS(speed.length) + (level === 'advanced' ? 2 * READ_MS : 0)); // (Advanced reads its two lines)
  // the whole drill, to the moment the finale begins
  return app;
}
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const rounds = (speed: readonly string[] = SOUNDS) => buildFinaleRounds(speed, SEED);
const optionNamed = (id: string) => screen.getByRole('button', { name: GRAPHEMES.get(id)!.display });
const covered = () => document.querySelectorAll('.finale__card--covered');
const waiting = () => document.querySelector('.finale__options--wait') !== null;

afterEach(() => { vi.useRealTimers(); });

describe('speed sounds finale: which sound is missing?', () => {
  it('follows the drill with "Look at these sounds" and a row of four sounds, none covered yet', async () => {
    const { audio } = await atFinale();
    expect(audio.played.at(-1)).toBe('instruction.finale-look');
    expect(document.querySelectorAll('.finale__card')).toHaveLength(4);
    expect(covered()).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent(/look at these sounds/i);
    expect(waiting()).toBe(true);
    for (const id of rounds()[0]!.shown) expect(screen.getByLabelText('Sounds to remember')).toHaveTextContent(GRAPHEMES.get(id)!.display);
  });

  it('after about three seconds covers one sound (the row keeps its layout) and asks which sound is missing', async () => {
    const { audio } = await atFinale();
    const before = document.querySelector('.finale__row')!.children.length;
    await tick(FINALE_LOOK_MS - 1);
    expect(covered()).toHaveLength(0);
    await tick(1);
    expect(covered()).toHaveLength(1);
    expect(document.querySelector('.finale__row')!.children).toHaveLength(before); // same slots, nothing removed
    expect(audio.played.at(-1)).toBe('instruction.finale-missing');
    expect(screen.getByRole('status')).toHaveTextContent(/which sound is missing/i);
    expect(waiting()).toBe(false);
    expect(screen.getAllByRole('button').filter((b) => b.closest('.options'))).toHaveLength(3);
  });

  it('a right pick plays that sound, praises, reveals the sound and goes to round two', async () => {
    const { audio } = await atFinale();
    await tick(FINALE_LOOK_MS);
    const r = rounds()[0]!;
    const missing = r.shown[r.hidden] as string;
    audio.played.length = 0;
    fireEvent.click(optionNamed(missing));
    await tick(0);
    expect(audio.played).toEqual([key(missing)]);
    expect(audio.sfxPlayed).toEqual(['right']);
    expect(covered()).toHaveLength(0);
    expect(document.querySelectorAll('.finale__card--reveal')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toMatch(/\w/);
    await tick(FINALE_HOLD_MS);
    expect(screen.getByLabelText('Round 2 of 2')).toBeInTheDocument();
    expect(audio.played.at(-1)).toBe('instruction.finale-look');
  });

  it('a wrong pick plays the tapped sound, then reveals the missing one and says its sound', async () => {
    const { audio } = await atFinale();
    await tick(FINALE_LOOK_MS);
    const r = rounds()[0]!;
    const missing = r.shown[r.hidden] as string;
    const wrong = r.options.find((id) => id !== missing)!;
    audio.played.length = 0;
    fireEvent.click(optionNamed(wrong));
    await tick(0);
    expect(audio.played).toEqual([key(wrong), key(missing)]);
    expect(audio.sfxPlayed).toEqual(['gentle']);
    expect(document.querySelectorAll('.finale__card--reveal')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent(`It was ${GRAPHEMES.get(missing)!.display}`);
  });

  it('only one try per round: after a pick the choices are locked', async () => {
    const { audio } = await atFinale();
    await tick(FINALE_LOOK_MS);
    const r = rounds()[0]!;
    fireEvent.click(optionNamed(r.options[0]!));
    await tick(0);
    const count = audio.played.length;
    for (const id of r.options) expect(optionNamed(id)).toBeDisabled();
    fireEvent.click(optionNamed(r.options[1]!));
    await tick(0);
    expect(audio.played).toHaveLength(count);
  });

  it('after two rounds the step finishes and moves on, with nothing scored or logged', async () => {
    const { store, audio } = await atFinale();
    for (const r of rounds()) {
      await tick(FINALE_LOOK_MS);
      fireEvent.click(optionNamed(r.shown[r.hidden] as string));
      await tick(FINALE_HOLD_MS + 10);
    }
    expect(store.getState().lesson?.step).toBe('meet');
    expect(store.getState().lesson?.log).toEqual([]);
    expect(audio.sfxPlayed).toEqual(['right', 'right']);
  });

  it('Skip during the finale ends the whole step and nothing more plays', async () => {
    const { store, audio } = await atFinale();
    await tick(FINALE_LOOK_MS);
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await tick(0);
    expect(store.getState().lesson?.step).toBe('meet');
    const count = audio.played.length;
    await tick(20_000);
    expect(audio.played).toHaveLength(count);
  });

  it('Skip stays visible during the finale, "Hear it" goes away', async () => {
    await atFinale();
    expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hear it' })).toBeNull();
  });

  it('is left out when fewer than four sounds were drilled: the step ends with the drill', async () => {
    const { store, audio } = await atFinale('intermediate', ['s', 'a', 't']);
    expect(store.getState().lesson?.step).toBe('meet');
    expect(audio.played).not.toContain('instruction.finale-look');
  });

  it('leaving the lesson stops it', async () => {
    const { audio, store } = await atFinale();
    act(() => store.getState().leaveLesson());
    const count = audio.played.length;
    await tick(20_000);
    expect(audio.played).toHaveLength(count);
  });

  it('Basic: spoken, with icons on the buttons; Advanced: written, not spoken', async () => {
    const basic = await atFinale('basic');
    expect(basic.audio.played.at(-1)).toBe('instruction.finale-look');
    expect(screen.getByRole('button', { name: 'Skip' }).querySelector('.speak__icon')).not.toBeNull();
    basic.store.getState().leaveLesson();
  });
  it('Advanced does not speak the lines', async () => {
    const { audio } = await atFinale('advanced');
    await tick(FINALE_LOOK_MS);
    expect(audio.played.filter((k) => k.startsWith('instruction.'))).toEqual([]);
    expect(screen.getByRole('status')).toHaveTextContent(/which sound is missing/i);
  });

  it('preloads its two spoken lines when the lesson has four or more speed sounds, and not otherwise', () => {
    const unit = findUnit('w1-u03')!.unit;
    expect(lessonAudioKeys(unit, lesson(SOUNDS))).toEqual(expect.arrayContaining(['instruction.finale-look', 'instruction.finale-missing']));
    expect(lessonAudioKeys(unit, lesson(['s', 'a', 't']))).not.toContain('instruction.finale-look');
  });
});
