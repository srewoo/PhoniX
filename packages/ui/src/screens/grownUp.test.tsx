import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { graphemeAudioKey, practiseList, type LessonState, type Level } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { renderApp } from '../test/harness';
import { MARK_MS, PASS_PAUSE_MS, SOUND_GAP_MS } from './speedRun';
import { MEET_TURN_MS } from './MeetCard';

const key = (id: string) => graphemeAudioKey(GRAPHEMES.get(id)!);
const lesson = (speed: readonly string[], extra: Partial<LessonState> = {}): LessonState =>
  ({ unitId: 'w1-u01', step: 'speed', speed, warmup: [], meaning: [], check: [], log: [], startedAt: 1_000, ...extra });
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const plays = (played: readonly string[], k: string) => played.filter((p) => p === k).length;
afterEach(() => { vi.useRealTimers(); });

interface Opts { level?: Level; listening?: boolean; speed?: readonly string[]; short?: boolean }
async function atSpeed({ level = 'basic', listening = true, speed = ['s', 'a', 't'], short }: Opts = {}) {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01', ...(listening ? { grownUpListening: true } : {}) }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  await vi.waitFor(() => expect(app.store.getState().profile).not.toBeNull());
  vi.useFakeTimers();
  act(() => app.store.setState({ lesson: lesson(speed, short ? { short: true } : {}), screen: { name: 'lesson' } }));
  return app;
}
/** Runs to the "your turn" moment after the first sound. */
async function toFirstMark() {
  await tick(0);
  await tick(PASS_PAUSE_MS[0]);
}

describe('speed sounds with a grown-up listening', () => {
  it('after a sound plays: "Your turn - say it!" (spoken on Basic) and a distinct "For grown-ups" strip', async () => {
    const { audio } = await atSpeed();
    await toFirstMark();
    expect(audio.played.slice(-2)).toEqual([key('s'), 'instruction.say-it']);
    expect(screen.getAllByRole('status').map((s) => s.textContent).join(' ')).toMatch(/your turn — say it/i);
    const strip = screen.getByRole('group', { name: /for grown-ups/i });
    expect(within(strip).getByText('For grown-ups')).toBeInTheDocument();
    expect(within(strip).getByRole('button', { name: '✓ Said it' })).toBeEnabled();
    expect(within(strip).getByRole('button', { name: '↺ Try again' })).toBeEnabled();
  });
  it('Intermediate: written only, nothing extra is spoken', async () => {
    const { audio } = await atSpeed({ level: 'intermediate' });
    await toFirstMark();
    expect(audio.played).not.toContain('instruction.say-it');
    expect(screen.getByRole('group', { name: /for grown-ups/i })).toBeInTheDocument();
  });
  it('"Said it" moves on at once to the next sound', async () => {
    const { audio } = await atSpeed();
    await toFirstMark();
    fireEvent.click(screen.getByRole('button', { name: '✓ Said it' }));
    await tick(SOUND_GAP_MS);
    expect(screen.getByRole('region', { name: 'Speed sounds' })).toHaveTextContent('a');
    expect(screen.queryByRole('group', { name: /for grown-ups/i })).toBeNull();
    expect(plays(audio.played, key('s'))).toBe(1);
  });
  it('"Try again" replays the sound, gives another turn, and is remembered per sound (local, unscored)', async () => {
    const { audio, store } = await atSpeed();
    await toFirstMark();
    fireEvent.click(screen.getByRole('button', { name: '↺ Try again' }));
    await tick(0);
    expect(plays(audio.played, key('s'))).toBe(2);
    expect(screen.getByRole('group', { name: /for grown-ups/i })).toBeInTheDocument(); // another turn
    await tick(0);
    expect(practiseList(store.getState().progress!)).toMatchObject([{ graphemeId: 's', count: 1 }]);
    expect(store.getState().lesson?.log).toEqual([]);
    expect(store.getState().progress?.srs).toEqual({});
  });
  it('never blocks: with no tap it moves on by itself and the drill finishes', async () => {
    const { store } = await atSpeed();
    await toFirstMark();
    await tick(MARK_MS);
    await tick(SOUND_GAP_MS);
    expect(screen.getByRole('region', { name: 'Speed sounds' })).toHaveTextContent('a');
    await tick(120_000);
    expect(store.getState().lesson?.step).toBe('meet');
  });
  it('Skip still ends the step during the moment', async () => {
    const { store } = await atSpeed();
    await toFirstMark();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await tick(0);
    expect(store.getState().lesson?.step).toBe('meet');
  });
  it('is not shown when the setting is off, or in the second (faster) pass', async () => {
    const off = await atSpeed({ listening: false });
    await toFirstMark();
    expect(screen.queryByRole('group', { name: /for grown-ups/i })).toBeNull();
    expect(off.audio.played).not.toContain('instruction.say-it');
  });
  it('the second pass has no marking moment', async () => {
    const { audio } = await atSpeed();
    await tick(0);
    for (let i = 0; i < 3; i++) { await tick(PASS_PAUSE_MS[0]); await tick(MARK_MS + SOUND_GAP_MS); }
    await tick(PASS_PAUSE_MS[1]);
    expect(screen.queryByRole('group', { name: /for grown-ups/i })).toBeNull();
    expect(plays(audio.played, 'instruction.say-it')).toBe(3);
  });
});

describe('speed sounds in a short lesson', () => {
  it('is one pass: no "Faster!", no second pass, no "which sound is missing" finale (even with 4 sounds)', async () => {
    const { audio, store } = await atSpeed({ level: 'intermediate', listening: false, speed: ['s', 'a', 't', 'p'], short: true });
    await tick(0);
    await tick(4 * (PASS_PAUSE_MS[0] + SOUND_GAP_MS) + 100);
    expect(store.getState().lesson?.step).toBe('meet');
    expect(audio.played).not.toContain('instruction.speed-faster');
    expect(audio.played.filter((k) => k.startsWith('phoneme.'))).toHaveLength(4);
    expect(audio.played).not.toContain('instruction.finale-missing');
  });
  it('the same sounds in a normal lesson still go on to the second pass and finale', async () => {
    const { store } = await atSpeed({ listening: false, speed: ['s', 'a', 't', 'p'] });
    await tick(0);
    await tick(4 * (PASS_PAUSE_MS[0] + SOUND_GAP_MS) + 100);
    expect(store.getState().lesson?.step).toBe('speed');
  });
});

describe('meet card with a grown-up listening', () => {
  async function meet(level: Level, listening = true) {
    const app = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01', ...(listening ? { grownUpListening: true } : {}) }),
    });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    await vi.waitFor(() => expect(app.store.getState().profile).not.toBeNull());
    vi.useFakeTimers();
    await act(async () => { await app.store.getState().startLesson('w1-u02'); });
    if (app.store.getState().lesson?.step === 'speed') await act(() => app.store.getState().advance());
    await tick(0);
    return app;
  }
  it('Basic: the sound plays, "Your turn. Say it!" is spoken, then the key word waits for the turn to end by itself', async () => {
    const { audio } = await meet('basic');
    expect(audio.played).toContain('phoneme.ih');
    expect(audio.played.slice(audio.played.indexOf('phoneme.ih'))[1]).toBe('instruction.say-it');
    expect(audio.played).not.toContain('word.pin');
    expect(screen.getAllByRole('group', { name: /for grown-ups/i }).length).toBeGreaterThan(0);
    await tick(MEET_TURN_MS);
    expect(audio.played).toContain('word.pin');
  });
  it('"Said it" lets the key word follow at once; "Try again" replays the sound and records it', async () => {
    const { audio, store } = await meet('basic');
    fireEvent.click(screen.getAllByRole('button', { name: '↺ Try again' })[0]!);
    await tick(0);
    expect(plays(audio.played, 'phoneme.ih')).toBe(2);
    expect(audio.played).not.toContain('word.pin');
    fireEvent.click(screen.getAllByRole('button', { name: '✓ Said it' })[0]!);
    await tick(0);
    expect(audio.played).toContain('word.pin');
    expect(practiseList(store.getState().progress!)).toMatchObject([{ graphemeId: 'i', count: 1 }]);
  });
  it('Intermediate: strip is there, "Try again" just plays the sound', async () => {
    const { audio, store } = await meet('intermediate');
    expect(audio.played).not.toContain('instruction.say-it');
    fireEvent.click(screen.getAllByRole('button', { name: '↺ Try again' })[0]!);
    await tick(0);
    expect(audio.played).toContain('phoneme.ih');
    expect(practiseList(store.getState().progress!)).toHaveLength(1);
  });
  it('is absent when the setting is off, and Next is never blocked', async () => {
    const { store } = await meet('basic', false);
    expect(screen.queryByRole('group', { name: /for grown-ups/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /i am ready to play/i }));
    await tick(0);
    expect(store.getState().lesson?.step).not.toBe('meet');
  });
  it('Next works at any moment with the setting on', async () => {
    const { store } = await meet('basic');
    fireEvent.click(screen.getByRole('button', { name: /i am ready to play/i }));
    await tick(0);
    expect(store.getState().lesson?.step).not.toBe('meet');
  });
});
