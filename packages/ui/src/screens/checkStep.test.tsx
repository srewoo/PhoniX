import { describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { emptyProgress, type LessonState, type PickRound } from '@phonix/core';
import { INSTRUCTIONS } from '@phonix/content';
import { renderApp } from '../test/harness';
import { CHECK_INSTRUCTION_KEYS, checkInstructionKey } from '../state/checkInstruction';

const word = (text: string, others: readonly string[]): PickRound => ({
  itemId: `w:${text}`, prompt: `word.${text}`, options: [text, ...others], answer: text, display: 'word', sounds: text.split(''),
});
const sound: PickRound = { itemId: 'g:s', prompt: 'phoneme.s', options: ['s', 'a'], answer: 's', display: 'grapheme' };
const ROUNDS: readonly PickRound[] = [word('sat', ['sip']), word('pat', ['pit']), sound];

async function atCheck(check: readonly PickRound[] = ROUNDS, step: 'check' | 'warmup' = 'check') {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'intermediate', createdAt: '2026-11-01' }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  const lesson: LessonState = step === 'check'
    ? { unitId: 'w1-u01', step, warmup: [], meaning: [], check, log: [], startedAt: 1_000 }
    : { unitId: 'w1-u01', step, warmup: check, meaning: [], check: [], log: [], startedAt: 1_000 };
  act(() => app.store.setState({ lesson, screen: { name: 'lesson' } }));
  return app;
}

const instructionsSaid = (played: readonly string[]) => played.filter((k) => k.startsWith('instruction.'));

describe('check instructions say what to do for each kind of round', () => {
  it('maps every kind of round to a key with concrete, spoken text', () => {
    expect(checkInstructionKey(sound)).toBe('instruction.check-sound');
    expect(checkInstructionKey({ ...sound, display: 'picture' })).toBe('instruction.check-picture');
    expect(checkInstructionKey({ ...sound, display: 'spoken' })).toBe('instruction.check-spoken');
    expect(checkInstructionKey({ ...sound, display: 'word' })).toBe('instruction.check-word');
    expect(checkInstructionKey({ ...sound, display: 'meaning' })).toBe('instruction.meaning');
    for (const key of CHECK_INSTRUCTION_KEYS) expect(INSTRUCTIONS[key]).toMatch(/tap|pick/i);
    expect(INSTRUCTIONS['instruction.check-spoken']).toMatch(/shape.*check/i);
  });

  it('says the intro once, then each kind of instruction only when the kind changes', async () => {
    const { audio, user } = await atCheck();
    await waitFor(() => expect(audio.played).toEqual(['instruction.check', 'instruction.check-word', 'word.sat']));
    expect(screen.getByText(INSTRUCTIONS['instruction.check-word'] as string)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'sat' }));
    await waitFor(() => expect(audio.played.at(-1)).toBe('word.pat'), { timeout: 2000 });
    await user.click(screen.getByRole('button', { name: 'pat' }));
    await waitFor(() => expect(audio.played.at(-1)).toBe('phoneme.s'), { timeout: 2000 });
    expect(instructionsSaid(audio.played)).toEqual(['instruction.check', 'instruction.check-word', 'instruction.check-sound']);
    await user.click(screen.getByRole('button', { name: /hear what to do/i }));
    expect(audio.played.at(-1)).toBe('instruction.check-sound');
  });
});

describe('the warm-up says what to do too', () => {
  it('says "wake up our ears" once, then the instruction for the kind of round', async () => {
    const { audio } = await atCheck(ROUNDS, 'warmup');
    await waitFor(() => expect(audio.played).toEqual(['instruction.warmup', 'instruction.check-word', 'word.sat']));
    expect(INSTRUCTIONS['instruction.warmup']).not.toMatch(/listen and pick/i);
  });
});

async function answerFirst(app: Awaited<ReturnType<typeof atCheck>>) {
  await waitFor(() => expect(app.audio.played).toContain('word.sat'));
  await app.user.click(screen.getByRole('button', { name: 'sat' }));
  await waitFor(() => expect(screen.getByRole('list', { name: 'Round 2 of 3' })).toBeInTheDocument(), { timeout: 2000 });
}

describe('starting the check again', () => {
  it('asks first; "No, keep going" keeps the place', async () => {
    const app = await atCheck();
    await answerFirst(app);
    await app.user.click(screen.getByRole('button', { name: /start the check again/i }));
    expect(screen.getByText('Start again from the first question?')).toBeInTheDocument();
    expect(app.audio.played.at(-1)).toBe('instruction.restart-ask');
    await app.user.click(screen.getByRole('button', { name: /no, keep going/i }));
    expect(app.store.getState().lesson?.checkRun).toBeUndefined();
    expect(screen.getByRole('list', { name: 'Round 2 of 3' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start the check again/i })).toBeInTheDocument();
  });

  it('goes back to question 1 with fresh rounds and says the intro again', async () => {
    const app = await atCheck();
    const { audio, user, store } = app;
    await answerFirst(app);
    await user.click(screen.getByRole('button', { name: /start the check again/i }));
    audio.played.length = 0;
    await user.click(screen.getByRole('button', { name: /yes, start again/i }));
    await waitFor(() => expect(store.getState().lesson?.checkRun).toBe(1));
    const lesson = store.getState().lesson!;
    expect(lesson.check).not.toBe(ROUNDS); // rebuilt for the unit
    expect(lesson.checkFrom).toBe(1);
    expect(screen.getByRole('list', { name: `Round 1 of ${lesson.check.length}` })).toBeInTheDocument();
    await waitFor(() => expect(audio.played[0]).toBe('instruction.check'));
  });
});

describe('Reward screen: stars', () => {
  it('shows the saved best stars after a lower redo, and says this try scored lower', async () => {
    const { store } = await atCheck();
    const progress = { ...emptyProgress('a'), unitResults: { 'w1-u01': { bestStars: 3 as const, attempts: 2, masteredOn: null } } };
    act(() => store.setState({
      lesson: null, screen: { name: 'reward' }, progress,
      lastResult: { unitId: 'w1-u01', progress, stars: 1, newSticker: false, newOwlItems: [], newBadges: [] },
    }));
    expect(await screen.findByLabelText('3 of 3 stars')).toBeInTheDocument();
    expect(screen.getByText('This try: 1 star. Your best stars stay.')).toBeInTheDocument();
  });

  it('shows just the stars when this try is the best', async () => {
    const { store } = await atCheck();
    const progress = { ...emptyProgress('a'), unitResults: { 'w1-u01': { bestStars: 2 as const, attempts: 1, masteredOn: null } } };
    act(() => store.setState({
      lesson: null, screen: { name: 'reward' }, progress,
      lastResult: { unitId: 'w1-u01', progress, stars: 2, newSticker: false, newOwlItems: [], newBadges: [] },
    }));
    expect(await screen.findByLabelText('2 of 3 stars')).toBeInTheDocument();
    expect(screen.queryByText(/this try/i)).not.toBeInTheDocument();
  });
});

describe('Reward screen: do the check again', () => {
  it('reruns just the check of the same unit', async () => {
    const { user, store } = await atCheck();
    act(() => store.setState({
      lesson: null, screen: { name: 'reward' },
      lastResult: { unitId: 'w1-u01', progress: emptyProgress('a'), stars: 2, newSticker: false, newOwlItems: [], newBadges: [] },
    }));
    await user.click(await screen.findByRole('button', { name: /do the check again/i }));
    await waitFor(() => expect(store.getState().screen.name).toBe('lesson'));
    expect(store.getState().lesson).toMatchObject({ unitId: 'w1-u01', step: 'check', checkOnly: true, log: [] });
    expect(screen.getByRole('list', { name: 'Step 1 of 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start the check again/i })).toBeInTheDocument();
  });
});
