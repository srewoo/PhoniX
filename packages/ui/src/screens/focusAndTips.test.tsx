import { describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import type { LessonState, Level, PickRound } from '@phonix/core';
import { findUnit } from '@phonix/content';
import { renderApp } from '../test/harness';
import { lessonAudioKeys } from '../state/lessonAudio';

async function meet(unitId: string, level: Level) {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  await act(() => app.store.getState().startLesson(unitId));
  if (app.store.getState().lesson?.step === 'speed') await act(() => app.store.getState().advance());
  return app;
}
const focusText = () => [...document.querySelectorAll('.sbtn__letter--focus')].map((n) => n.textContent);

describe('focus colour on the meet card', () => {
  it('colours the unit focus in the key word (sh in ship)', async () => {
    await meet('w3-u01', 'intermediate');
    await waitFor(() => expect(document.querySelector('.meet__example .sbtn')).not.toBeNull());
    expect(focusText()).toContain('sh');
    expect(focusText().every((t) => t === 'sh')).toBe(true);
  });
  it('colours both halves of a split digraph in the a_e unit', async () => {
    await meet('w4-u01', 'basic');
    await waitFor(() => expect(document.querySelector('.meet__example .sbtn')).not.toBeNull());
    expect(focusText().sort()).toEqual(['a', 'e']);
  });
  it('Advanced keeps the plain word: no colour, no marks', async () => {
    await meet('w3-u01', 'advanced');
    await waitFor(() => expect(document.querySelector('.meet__example')).not.toBeNull());
    expect(document.querySelector('.sbtn')).toBeNull();
    expect(focusText()).toEqual([]);
  });
});

describe('focus colour on the meet card has a second cue besides colour', () => {
  it('marks focus letters with data-focus and the focused word with a class (bold weight comes from them)', async () => {
    await meet('w3-u01', 'intermediate');
    await waitFor(() => expect(document.querySelector('.meet__example .sbtn')).not.toBeNull());
    expect([...document.querySelectorAll('.meet__example [data-focus="true"]')].map((n) => n.textContent)).toEqual(['sh']);
    expect(document.querySelector('.meet__example .sbtn')).toHaveClass('sbtn--focused');
  });
});

describe('no focus colour on any answer choice (it can give the answer away)', () => {
  const round: PickRound = { itemId: 'w:ship', prompt: 'word.ship', options: ['ship', 'sip'], answer: 'ship', display: 'word' };
  const lesson = (unitId: string, step: 'warmup' | 'check'): LessonState => ({
    unitId, step, warmup: step === 'warmup' ? [round] : [], meaning: [], check: step === 'check' ? [round] : [], log: [], startedAt: 1_000,
  });
  async function check(unitId: string, step: 'warmup' | 'check') {
    const app = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'intermediate', createdAt: '2026-11-01' }),
    });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    act(() => app.store.setState({ lesson: lesson(unitId, step), screen: { name: 'lesson' } }));
    return app;
  }
  it.each(['warmup', 'check'] as const)('the %s shows no focus colour or weight on word choices (the marks stay)', async (step) => {
    await check('w3-u01', step);
    await screen.findByRole('button', { name: 'ship' });
    expect(document.querySelectorAll('.sbtn__letter--focus, [data-focus], .sbtn--focused')).toHaveLength(0);
    expect(document.querySelectorAll('.sbtn').length).toBeGreaterThan(0);
  });
  it.each(['w1-u01', 'w1-u02'])('stays plain in the warm-up of %s, where the choices contain the unit sounds', async (unit) => {
    await check(unit, 'warmup');
    await screen.findByRole('button', { name: 'ship' });
    expect(document.querySelectorAll('.sbtn__letter--focus')).toHaveLength(0);
  });
});

describe('how-to-say-it tips on the meet card', () => {
  it('shows each tipped sound its tip as text with a button that says it again', async () => {
    const { user, audio } = await meet('w1-u01', 'intermediate');
    expect(await screen.findAllByText('How to say it')).toHaveLength(4); // s, a, t, p
    const again = screen.getByRole('button', { name: 'Hear the tip again for t' });
    audio.played.length = 0;
    await user.click(again);
    expect(audio.played).toEqual(['instruction.tip-t']);
  });
  it('on Basic says each tip as its sound is presented, after the key word, then offers it again with an icon', async () => {
    const { audio } = await meet('w1-u02', 'basic');
    await waitFor(() => expect(audio.played).toContain('instruction.tip-n'));
    const seq = audio.played.filter((k) => /^(phoneme\.|word\.|instruction\.tip-)/.test(k));
    expect(seq).toEqual(['phoneme.ih', 'word.pin', 'instruction.tip-ih', 'phoneme.n', 'word.pin', 'instruction.tip-n']);
    expect(screen.getAllByRole('button', { name: /hear the tip again/i })[0]).toHaveTextContent('👄');
  });
  it('shows one tip for c and k (same sound) and none for sounds without a tip', async () => {
    await meet('w1-u05', 'intermediate');
    expect(await screen.findAllByText('How to say it')).toHaveLength(1);
  });
  it('a unit with no tipped sound shows no tip block', async () => {
    await meet('w5-u08', 'intermediate'); // ar
    await screen.findByRole('button', { name: /i am ready to play/i });
    expect(screen.queryByText('How to say it')).toBeNull();
  });
  it('preloads the tips of the unit and the tip button label', async () => {
    const { store } = await meet('w1-u01', 'basic');
    const keys = lessonAudioKeys(findUnit('w1-u01')!.unit, store.getState().lesson!);
    expect(keys).toEqual(expect.arrayContaining(['instruction.tip-s', 'instruction.tip-ae', 'instruction.tip-t', 'instruction.tip-p', 'instruction.label-hear-tip']));
    expect(keys).not.toContain('instruction.tip-b');
  });
});
