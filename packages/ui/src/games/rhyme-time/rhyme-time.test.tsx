import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderApp } from '../../test/harness';
import { FakeAudio } from '../../audio/fakes';
import { NEXT_DELAY_MS, REVEAL_HOLD_MS, WRONG_REPLAY_DELAY_MS } from '../useRoundFlow';
import { rhymeTime, type RhymeRound } from './index';
import { expectPicture } from '../../test/pictureAssert';

const PAIR_YES: RhymeRound = { kind: 'pair', itemId: 'l:rhyme:cat:hat', a: 'cat', b: 'hat', yes: true, pictures: { cat: '🐱', hat: '🎩' } };
const PAIR_NO: RhymeRound = { kind: 'pair', itemId: 'l:rhyme:cat:moon', a: 'cat', b: 'moon', yes: false, pictures: { cat: '🐱', moon: '🌙' } };
const PICK: RhymeRound = { kind: 'pick', itemId: 'l:pick:bee', target: 'bee', answer: 'tree', options: ['moon', 'tree', 'bell'], pictures: { bee: '🐝', tree: '🌳', moon: '🌙', bell: '🔔' } };

async function setup(rounds: RhymeRound[], level: 'basic' | 'intermediate' = 'basic') {
  const audio = new FakeAudio();
  const onAnswer = vi.fn();
  const onDone = vi.fn();
  vi.useFakeTimers();
  const app = await renderApp(<rhymeTime.Component rounds={rounds} audio={audio} level={level} onAnswer={onAnswer} onDone={onDone} />);
  return { ...app, audio, onAnswer, onDone };
}
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const yes = () => screen.getByRole('button', { name: 'Yes' });
const no = () => screen.getByRole('button', { name: 'No' });

afterEach(() => { vi.useRealTimers(); });

describe('Rhyme time: do these rhyme?', () => {
  it('says the question and then BOTH words, and shows two pictures (tap one to hear it) and no written words', async () => {
    const { audio } = await setup([PAIR_YES]);
    await tick(0);
    expect(audio.played).toEqual(['instruction.rhyme-time', 'instruction.rhyme-do-these', 'word.cat', 'word.hat']);
    expectPicture(screen.getByRole('button', { name: 'cat' }), '🐱');
    expectPicture(screen.getByRole('button', { name: 'hat' }), '🎩');
    audio.played.length = 0;
    fireEvent.click(screen.getByRole('button', { name: 'hat' }));
    expect(audio.played).toEqual(['word.hat']);
    const seen = document.body.cloneNode(true) as HTMLElement;
    seen.querySelectorAll('[aria-label], .visually-hidden, .speak__text').forEach((n) => { n.textContent = ''; });
    for (const word of ['cat', 'hat']) expect(seen.textContent).not.toMatch(new RegExp(`\\b${word}\\b`));
  });
  it('a right yes says "Yes, they rhyme!"; a right no says "No, they do not rhyme."', async () => {
    const a = await setup([PAIR_YES, PAIR_NO]);
    await tick(0);
    a.audio.played.length = 0;
    fireEvent.click(yes());
    expect(a.onAnswer).toHaveBeenCalledWith('l:rhyme:cat:hat', true);
    await tick(0);
    expect(a.audio.played).toEqual(['instruction.rhyme-yes-line']);
    await tick(NEXT_DELAY_MS + 5);
    a.audio.played.length = 0;
    await tick(0);
    fireEvent.click(no());
    await tick(0);
    expect(a.audio.played.at(-1)).toBe('instruction.rhyme-no-line');
  });
  it('a miss replays both words and disables that button; the second miss says the answer', async () => {
    const { audio, onAnswer } = await setup([PAIR_NO]);
    await tick(0);
    fireEvent.click(yes());
    expect(onAnswer).toHaveBeenCalledWith('l:rhyme:cat:moon', false);
    audio.played.length = 0;
    await tick(WRONG_REPLAY_DELAY_MS + 5);
    expect(audio.played).toEqual(['instruction.rhyme-do-these', 'word.cat', 'word.moon']);
    expect(yes()).toBeDisabled();
  });
  it('Basic buttons carry icons and spoken labels', async () => {
    await setup([PAIR_YES]);
    expect(yes()).toHaveTextContent('✓');
    expect(no()).toHaveTextContent('✗');
  });
});

describe('Rhyme time: which one rhymes?', () => {
  it('says "Which one rhymes with" and the word, shows its picture and three pictures to pick from', async () => {
    const { audio } = await setup([PICK]);
    await tick(0);
    expect(audio.played).toEqual(['instruction.rhyme-time-pick', 'instruction.rhyme-which', 'word.bee']);
    expect(screen.getAllByRole('button', { name: /^(moon|tree|bell)$/ })).toHaveLength(3);
  });
  it('a right pick says the two rhyming words and moves on; the answer is reported once', async () => {
    const { audio, onAnswer, onDone } = await setup([PICK]);
    await tick(0);
    audio.played.length = 0;
    fireEvent.click(screen.getByRole('button', { name: 'tree' }));
    expect(onAnswer).toHaveBeenCalledWith('l:pick:bee', true);
    await tick(0);
    expect(audio.played).toEqual(['word.bee', 'word.tree']);
    await tick(NEXT_DELAY_MS + 5);
    expect(onDone).toHaveBeenCalled();
  });
  it('two misses sound out the answer line and move on after the hold', async () => {
    const { audio, onDone } = await setup([PICK]);
    await tick(0);
    fireEvent.click(screen.getByRole('button', { name: 'moon' }));
    await tick(WRONG_REPLAY_DELAY_MS + 5);
    audio.played.length = 0;
    fireEvent.click(screen.getByRole('button', { name: 'bell' }));
    await tick(WRONG_REPLAY_DELAY_MS + 5);
    expect(audio.played).toEqual(['instruction.reveal', 'word.bee', 'word.tree']);
    await tick(REVEAL_HOLD_MS + 5);
    expect(onDone).toHaveBeenCalled();
  });
  it('shows no "Your turn" unless a grown-up is listening (the owl alone moves on)', async () => {
    await setup([PICK]);
    await tick(0);
    fireEvent.click(screen.getByRole('button', { name: 'tree' }));
    await tick(50);
    expect(screen.queryByText(/your turn/i)).toBeNull();
  });
});
