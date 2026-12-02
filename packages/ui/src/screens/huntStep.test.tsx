import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { type HuntRound, type LessonState, type Level } from '@phonix/core';
import { renderApp } from '../test/harness';
import { NEXT_DELAY_MS, WRONG_REPLAY_DELAY_MS } from '../games/useRoundFlow';
import { expectPicture } from '../test/pictureAssert';

const ROUNDS: HuntRound[] = [
  { itemId: 'hunt:pig:p', word: 'pig', picture: '🐷', sound: 'p', first: 'p', yes: true },
  { itemId: 'hunt:sun:p', word: 'sun', picture: '☀️', sound: 'p', first: 's', yes: false },
  { itemId: 'hunt:pen:p', word: 'pen', picture: '🖊️', sound: 'p', first: 'p', yes: true },
  { itemId: 'hunt:map:s', word: 'map', picture: '🗺️', sound: 's', first: 'm', yes: false },
];
const lesson = (): LessonState => ({ unitId: 'w1-u03', step: 'hunt', hunt: ROUNDS, warmup: [], meaning: [], check: [], log: [], startedAt: 1_000 });

async function atHunt(level: Level = 'intermediate') {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  fireEvent.click(await screen.findByRole('button', { name: /ava/i }));
  await vi.waitFor(() => expect(app.store.getState().profile).not.toBeNull());
  vi.useFakeTimers();
  act(() => app.store.setState({ lesson: lesson(), screen: { name: 'lesson' } }));
  return app;
}
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const yes = () => screen.getByRole('button', { name: 'Yes' });
const no = () => screen.getByRole('button', { name: 'No' });
const line = (word: string, sound: string) => [`word.${word}`, 'instruction.hunt-starts', `phoneme.${sound}`];

afterEach(() => { vi.useRealTimers(); });

describe('sound hunt step', () => {
  it('says the instruction once, then "Listen", the word, "Does it start with", and the sound', async () => {
    const { audio } = await atHunt();
    await tick(0);
    expect(audio.played).toEqual(['instruction.hunt', 'instruction.hunt-listen', 'word.pig', 'instruction.hunt-does', 'phoneme.p']);
    expectPicture(screen.getByRole('img', { name: 'pig' }), '🐷');
  });

  it('a right "yes" plays the right sound effect and moves on at once, without scoring (the line would only repeat the question)', async () => {
    const { audio, store } = await atHunt();
    await tick(0);
    audio.played.length = 0;
    fireEvent.click(yes());
    expect(audio.sfxPlayed).toEqual(['right']);
    await tick(0);
    expect(audio.played).toEqual([]);
    await tick(NEXT_DELAY_MS);
    expect(screen.getByRole('img', { name: 'sun' })).toBeInTheDocument();
    expect(store.getState().lesson?.log).toEqual([]);
    expect(store.getState().lesson?.step).toBe('hunt');
  });

  it('a right "no" says what the word starts with, and the next round waits for the whole line (real-length clips, nothing cut off)', async () => {
    const { audio } = await atHunt();
    await tick(0);
    fireEvent.click(yes()); await tick(NEXT_DELAY_MS + 10); // round 1 (pig) right
    audio.clipMs = 500;
    await tick(5000); // let round 2's prompt finish
    audio.played.length = 0; audio.cutOff.length = 0;
    fireEvent.click(no()); // sun does not start with p: right
    await tick(0);
    expect(audio.played).toEqual(['word.sun']);
    await tick(NEXT_DELAY_MS + 100); // the old fixed delay has passed, the line has not finished
    expect(screen.getByRole('img', { name: 'sun' })).toBeInTheDocument();
    expect(audio.played).toEqual(line('sun', 's').slice(0, 2));
    await tick(3000);
    expect(audio.cutOff).toEqual([]);
    expect(audio.played.slice(0, 3)).toEqual(line('sun', 's'));
    expect(screen.getByRole('img', { name: 'pen' })).toBeInTheDocument();
    expect(audio.played[3]).toBe('instruction.hunt-listen');
  });

  it('a wrong answer says the first sound of the word ("sun starts with s"), once, and the right answer then says nothing more', async () => {
    const { audio } = await atHunt();
    await tick(0);
    fireEvent.click(yes()); await tick(NEXT_DELAY_MS + 10); // round 1 right
    await tick(0);
    audio.played.length = 0; audio.sfxPlayed.length = 0;
    fireEvent.click(yes()); // sun does NOT start with p
    expect(audio.sfxPlayed).toEqual(['gentle']);
    await tick(WRONG_REPLAY_DELAY_MS);
    expect(audio.played).toEqual(line('sun', 's'));
    expect(yes()).toBeDisabled();
    expect(yes().className).toContain('options__item--wrong');
    audio.played.length = 0;
    fireEvent.click(no());
    await tick(0);
    expect(audio.played).toEqual([]);
    expect(audio.sfxPlayed).toEqual(['gentle', 'right']);
  });

  it('a wrong answer on a yes round says the word starts with the asked sound', async () => {
    const { audio } = await atHunt();
    await tick(0);
    audio.played.length = 0;
    fireEvent.click(no());
    await tick(WRONG_REPLAY_DELAY_MS);
    expect(audio.played).toEqual(line('pig', 'p'));
  });

  it('"Hear it again" repeats the question', async () => {
    const { audio } = await atHunt();
    await tick(0);
    audio.played.length = 0;
    fireEvent.click(screen.getByRole('button', { name: /hear it again/i }));
    await tick(0);
    expect(audio.played).toEqual(['instruction.hunt-listen', 'word.pig', 'instruction.hunt-does', 'phoneme.p']);
  });

  it('finishes after the last round and goes on to the first game, logging nothing', async () => {
    const { store } = await atHunt();
    await tick(0);
    for (const r of ROUNDS) {
      fireEvent.click(r.yes ? yes() : no());
      await tick(NEXT_DELAY_MS + 10);
    }
    expect(store.getState().lesson?.step).toBe('game1');
    expect(store.getState().lesson?.log).toEqual([]);
  });

  it('Basic: big yes and no buttons with icons, a spoken instruction, no written question', async () => {
    const { audio } = await atHunt('basic');
    await tick(0);
    expect(audio.played[0]).toBe('instruction.hunt');
    expect(yes().querySelector('.speak__icon')).toHaveTextContent('✓');
    expect(no().querySelector('.speak__icon')).toHaveTextContent('✗');
    expect(screen.queryByText(/start with/i)).toBeNull();
  });

  it('Intermediate: the question is written too, and buttons are plain', async () => {
    await atHunt('intermediate');
    await tick(0);
    expect(document.querySelector('.hunt__question')).toHaveTextContent('Does pig start with p?');
    expect(yes().querySelector('.speak__icon')).toBeNull();
  });

  it('Advanced: the instruction and question are written, not spoken (the word and sound are still played)', async () => {
    const { audio } = await atHunt('advanced');
    await tick(0);
    expect(document.querySelector('.hunt__question')).toHaveTextContent('Does pig start with p?');
    expect(audio.played).toEqual(['instruction.hunt-listen', 'word.pig', 'instruction.hunt-does', 'phoneme.p']);
    expect(audio.played).not.toContain('instruction.hunt');
  });

  it('counts as a step in the lesson dots (meet, hunt, two games, check; an empty warm-up is not a step)', async () => {
    await atHunt();
    expect(screen.getByLabelText('Step 2 of 5')).toBeInTheDocument();
  });

  it('the picture is named for screen readers and the answers are real buttons', async () => {
    await atHunt();
    await tick(0);
    expect(screen.getByRole('img', { name: 'pig' })).toBeInTheDocument();
    expect(yes().tagName).toBe('BUTTON');
    expect(no().tagName).toBe('BUTTON');
  });
});
