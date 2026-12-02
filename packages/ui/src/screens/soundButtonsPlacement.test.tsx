import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Level, LessonState, PickRound } from '@phonix/core';
import { FakeAudio } from '../audio/fakes';
import { rhymePond } from '../games/rhyme-pond';
import { wordFishing } from '../games/word-fishing';
import { renderApp } from '../test/harness';

async function lessonAt(level: Level, lesson: LessonState | null, unitId = 'w1-u01') {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  if (lesson) act(() => app.store.setState({ lesson, screen: { name: 'lesson' } }));
  else {
    await act(() => app.store.getState().startLesson(unitId));
    if (app.store.getState().lesson?.step === 'speed') await act(() => app.store.getState().advance());
  }
  return app;
}

const wordRound: PickRound = { itemId: 'w:ship', prompt: 'word.ship', options: ['ship', 'sip'], answer: 'ship', display: 'word' };
const checkLesson = (rounds: readonly PickRound[]): LessonState =>
  ({ unitId: 'w1-u01', step: 'check', warmup: [], meaning: [], check: rounds, log: [], startedAt: 1_000 });

describe('sound buttons on the meet card', () => {
  it.each(['basic', 'intermediate'] as const)('%s: key word has live marks; a mark plays its sound, the word plays the word', async (level) => {
    const { user, audio } = await lessonAt(level, null);
    await waitFor(() => expect(screen.getAllByRole('group', { name: /sound buttons for/i }).length).toBeGreaterThan(0));
    const group = screen.getAllByRole('group', { name: /sound buttons for/i })[0]!;
    const mark = group.querySelector<HTMLButtonElement>('.sbtn__mark')!;
    audio.played.length = 0;
    await user.click(mark);
    expect(audio.played.at(-1)).toMatch(/^phoneme\./);
    await user.click(group.querySelector<HTMLButtonElement>('.sbtn__word')!);
    expect(audio.played.at(-1)).toMatch(/^word\./);
  });
  it('advanced keeps the plain key word button, with no marks', async () => {
    await lessonAt('advanced', null);
    await waitFor(() => expect(document.querySelector('.meet__example')).not.toBeNull());
    expect(document.querySelector('.sbtn')).toBeNull();
    expect(document.querySelector('button.meet__example')).not.toBeNull();
  });
});

describe('static sound buttons on word answer choices', () => {
  it('Intermediate: word options carry decorative marks and still pick the answer', async () => {
    const { user, audio } = await lessonAt('intermediate', checkLesson([wordRound]));
    const ship = await screen.findByRole('button', { name: 'ship' });
    expect(ship.querySelectorAll('.sbtn__mark[aria-hidden="true"]')).toHaveLength(3);
    expect(ship.querySelector('button')).toBeNull();
    await user.click(ship);
    expect(audio.sfxPlayed).not.toContain('gentle');
  });
  it('Advanced: word options are plain', async () => {
    await lessonAt('advanced', checkLesson([wordRound]));
    await screen.findByRole('button', { name: 'ship' });
    expect(document.querySelector('.sbtn')).toBeNull();
  });
  it('heart-word options stay plain (they are not decodable)', async () => {
    const heart: PickRound = { itemId: 'h:the', prompt: 'word.the', options: ['the', 'she'], answer: 'the', display: 'word' };
    await lessonAt('intermediate', checkLesson([heart]));
    await screen.findByRole('button', { name: 'the' });
    expect(document.querySelector('.sbtn')).toBeNull();
  });
});

describe('static sound buttons in games', () => {
  it('Word Fishing shows marks on the fish word (also nonsense) below Advanced, none on Advanced, and tapping still sounds it out', async () => {
    const round = { itemId: 'n:zat', word: { text: 'chop', graphemes: ['ch', 'o', 'p'] }, real: true };
    const audio = new FakeAudio();
    const props = { rounds: [round], audio, onAnswer: vi.fn(), onDone: () => {} };
    const { container, unmount } = render(<wordFishing.Component {...props} level="intermediate" />);
    expect(container.querySelectorAll('.sbtn__mark[aria-hidden="true"]')).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: /tap to sound it out/i }));
    await waitFor(() => expect(audio.played).toContain('phoneme.ch'));
    unmount();
    const adv = render(<wordFishing.Component {...props} level="advanced" />);
    expect(adv.container.querySelector('.sbtn')).toBeNull();
  });
  it('Rhyme Pond Intermediate marks the prompt and every tile; Advanced does not', () => {
    const round = { itemId: 'w:cat', prompt: 'mat', answer: 'cat', options: ['cat', 'dog', 'pin'] };
    const props = { rounds: [round], audio: new FakeAudio(), onAnswer: vi.fn(), onDone: () => {} };
    const mid = render(<rhymePond.Component {...props} level="intermediate" />);
    expect(mid.container.querySelectorAll('.sbtn')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'cat' })).toBeInTheDocument();
    mid.unmount();
    expect(render(<rhymePond.Component {...props} level="advanced" />).container.querySelector('.sbtn')).toBeNull();
  });
  it('Rhyme Pond never colours the focus sound (a coloured tile would give the answer away)', () => {
    const round = { itemId: 'w:cat', prompt: 'mat', answer: 'cat', options: ['cat', 'dog', 'pin'] };
    const props = { rounds: [round], audio: new FakeAudio(), onAnswer: vi.fn(), onDone: () => {} };
    const { container } = render(<rhymePond.Component {...props} level="intermediate" focus={['a']} />);
    expect(container.querySelectorAll('.sbtn').length).toBeGreaterThan(0); // the marks stay
    expect(container.querySelectorAll('.sbtn__letter--focus, [data-focus]')).toHaveLength(0);
  });
  it('Word Fishing colours the focus sound in the fish word', () => {
    const round = { itemId: 'n:zat', word: { text: 'chop', graphemes: ['ch', 'o', 'p'] }, real: true };
    const props = { rounds: [round], audio: new FakeAudio(), onAnswer: vi.fn(), onDone: () => {} };
    const { container } = render(<wordFishing.Component {...props} level="intermediate" focus={['ch']} />);
    expect([...container.querySelectorAll('.sbtn__letter--focus')].map((n) => n.textContent)).toEqual(['ch']);
  });
});
