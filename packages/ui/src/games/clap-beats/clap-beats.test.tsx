import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { FakeAudio } from '../../audio/fakes';
import { NEXT_DELAY_MS, REVEAL_HOLD_MS, WRONG_REPLAY_DELAY_MS } from '../useRoundFlow';
import { clapBeats, type BeatRound } from './index';
import { MAX_TAPS, TAP_DEBOUNCE_MS } from './logic';
import { expectPicture } from '../../test/pictureAssert';

const ROUNDS: BeatRound[] = [
  { itemId: 'l:beats:butterfly', word: 'butterfly', picture: '🦋', beats: 3 },
  { itemId: 'l:beats:sun', word: 'sun', picture: '☀️', beats: 1 },
];

function setup() {
  vi.useFakeTimers();
  const audio = new FakeAudio();
  const onAnswer = vi.fn();
  const onDone = vi.fn();
  const view = render(<clapBeats.Component rounds={ROUNDS} audio={audio} level="basic" onAnswer={onAnswer} onDone={onDone} />);
  return { audio, onAnswer, onDone, ...view };
}
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const drum = () => screen.getByRole('button', { name: /drum/i });
const check = () => screen.getByRole('button', { name: 'Check' });
const dots = () => document.querySelectorAll('.beats__dot').length;
/** Taps the drum `n` times, a clear gap apart (a real clap rhythm). */
async function tapDrum(n: number, gap = 300) {
  for (let i = 0; i < n; i++) { fireEvent.click(drum()); await tick(gap); }
}

afterEach(() => { vi.useRealTimers(); });

describe('Clap the beats', () => {
  it('says what to do, then the word, and shows a picture, a big drum and Check (an ear and icons on Basic)', async () => {
    const { audio, container } = setup();
    await tick(0);
    expect(audio.played).toEqual(['instruction.clap-beats', 'word.butterfly']);
    expectPicture(screen.getByRole('button', { name: 'butterfly' }), '🦋');
    expect(drum()).toHaveTextContent('🥁');
    expect(check()).toBeDisabled(); // nothing tapped yet
    // No written word is on screen: only pictures (names live in aria labels).
    const seen = container.cloneNode(true) as HTMLElement;
    seen.querySelectorAll('[aria-label], .visually-hidden').forEach((n) => { n.textContent = ''; });
    expect(seen.textContent).not.toContain('butterfly');
  });
  it('counts each tap as a dot with a tap sound, then Check with the right count is right and the word is said again', async () => {
    const { audio, onAnswer } = setup();
    await tick(0);
    audio.played.length = 0;
    await tapDrum(3);
    expect(dots()).toBe(3);
    expect(audio.sfxPlayed.filter((s) => s === 'tap')).toHaveLength(3);
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledWith('l:beats:butterfly', true);
    expect(audio.sfxPlayed).toContain('right');
    await tick(0);
    expect(audio.played).toEqual(['word.butterfly']);
    await tick(NEXT_DELAY_MS);
    expect(screen.getByRole('button', { name: 'sun' })).toBeInTheDocument();
    expect(dots()).toBe(0); // a fresh round starts empty
  });
  it('a double tap is one tap: taps closer than the debounce are ignored, taps after it count', async () => {
    const { audio } = setup();
    await tick(0);
    fireEvent.click(drum());
    await tick(TAP_DEBOUNCE_MS - 40);
    fireEvent.click(drum());
    expect(dots()).toBe(1);
    await tick(TAP_DEBOUNCE_MS);
    fireEvent.click(drum());
    expect(dots()).toBe(2);
    expect(audio.sfxPlayed.filter((s) => s === 'tap')).toHaveLength(2);
  });
  it('counts at most MAX_TAPS, so a long drum roll cannot run on', async () => {
    setup();
    await tick(0);
    await tapDrum(MAX_TAPS + 3);
    expect(dots()).toBe(MAX_TAPS);
  });
  it('Start again clears the taps', async () => {
    setup();
    await tick(0);
    await tapDrum(2);
    fireEvent.click(screen.getByRole('button', { name: 'Start again' }));
    expect(dots()).toBe(0);
    expect(check()).toBeDisabled();
  });
  it('a wrong count is reported once, clears the taps and says the word again; the second miss shows the real beats as dots and says the word', async () => {
    const { audio, onAnswer, onDone } = setup();
    await tick(0);
    await tapDrum(2);
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledWith('l:beats:butterfly', false);
    expect(audio.sfxPlayed).toContain('gentle');
    expect(dots()).toBe(0); // cleared at once, so an eager new try is never wiped by the replay
    audio.played.length = 0;
    await tick(WRONG_REPLAY_DELAY_MS + 5);
    expect(audio.played).toEqual(['word.butterfly']);
    expect(dots()).toBe(0);
    await tapDrum(4);
    audio.played.length = 0;
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledTimes(1); // only the first try is reported
    await tick(WRONG_REPLAY_DELAY_MS + 5);
    expect(audio.played).toEqual(['instruction.reveal', 'word.butterfly']);
    expect(dots()).toBe(3); // the word's real beats
    expect(document.querySelector('.beats--answer')).not.toBeNull();
    expect(drum()).toBeDisabled();
    await tick(REVEAL_HOLD_MS + 5);
    expect(screen.getByRole('button', { name: 'sun' })).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });
  it('finishes after the last round', async () => {
    const { onDone } = setup();
    await tick(0);
    await tapDrum(3); fireEvent.click(check()); await tick(NEXT_DELAY_MS + 50);
    await tapDrum(1); fireEvent.click(check()); await tick(NEXT_DELAY_MS + 50);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
