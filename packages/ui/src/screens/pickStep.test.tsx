import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import type { PickRound } from '@phonix/core';
import { renderApp } from '../test/harness';
import { PickStep } from './PickStep';
import { expectPicture } from '../test/pictureAssert';

const round: PickRound = { itemId: 'w:ship', prompt: 'word.ship', options: ['ship', 'sip'], answer: 'ship', display: 'word' };

describe('PickStep wrong answer (spec section 5)', () => {
  it('plays the gentle sound, then replays the prompt and re-offers the same round', async () => {
    const { user, audio } = await renderApp(<PickStep rounds={[round]} instructionKey="instruction.check" />);
    await waitFor(() => expect(audio.played).toEqual(['instruction.check', 'word.ship']));
    await user.click(screen.getByRole('button', { name: 'sip' }));
    expect(audio.sfxPlayed).toEqual(['gentle']);
    await waitFor(() => expect(audio.played).toEqual(['instruction.check', 'word.ship', 'word.ship']));
    expect(screen.getByRole('button', { name: 'ship' })).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent(/listen again/i);
  });
});

describe('PickStep second miss (review M1)', () => {
  it('shows the answer with a tick and says it, sounding it out, then moves on', async () => {
    const r: PickRound = { ...round, options: ['ship', 'sip', 'chip'], sounds: ['sh', 'i', 'p'] };
    const { user, audio } = await renderApp(<PickStep rounds={[r]} instructionKey="instruction.check" />);
    await waitFor(() => expect(audio.played).toEqual(['instruction.check', 'word.ship']));
    await user.click(screen.getByRole('button', { name: 'sip' }));
    expect(screen.getByRole('button', { name: 'sip' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'chip' }));
    expect(screen.getByRole('status')).toHaveTextContent(/here is the answer/i);
    expect(screen.getByRole('button', { name: 'ship' })).toHaveTextContent('✓');
    await waitFor(() => expect(audio.played.slice(-5)).toEqual(['instruction.reveal', 'phoneme.sh', 'phoneme.ih', 'phoneme.p', 'word.ship']));
  });
  it('shows pictures, not words, for a picture round', async () => {
    const r: PickRound = { ...round, display: 'picture', pictures: { ship: '🚢', sip: '🥤' } };
    await renderApp(<PickStep rounds={[r]} instructionKey="instruction.check" />);
    expectPicture(screen.getByRole('button', { name: 'ship' }), '🚢');
    expect(screen.queryByText('ship')).toBeNull();
  });
  it('writes the heart word I as a capital', async () => {
    const r: PickRound = { itemId: 'h:i', prompt: 'word.i', options: ['i', 'the'], answer: 'i', display: 'word' };
    await renderApp(<PickStep rounds={[r]} instructionKey="instruction.check" />);
    expect(screen.getByRole('button', { name: 'I' })).toBeInTheDocument();
  });
});

/** Blend-by-ear rounds reveal their choices only after the sounds have played twice (about 700 ms apart): wait for them. */
const LATE = { timeout: 4000 };

describe('Basic check blends by ear (no whole word before the answer)', () => {
  const pic: PickRound = {
    itemId: 'w:pin', prompt: 'word.pin', options: ['pin', 'pan', 'ant'], answer: 'pin', display: 'picture',
    pictures: { pin: '📌', pan: '🍳', ant: '🐜' }, sounds: ['p', 'i', 'n'],
  };
  const spoken: PickRound = { ...pic, display: 'spoken', pictures: undefined, options: ['this', 'that', 'thin'], answer: 'this', sounds: ['th-v', 'i', 's'] };
  it('a picture item plays the separate sounds, and says the word only after a right answer', async () => {
    const { user, audio } = await renderApp(<PickStep rounds={[pic]} instructionKey="instruction.check" />);
    await screen.findByRole('button', { name: 'pin' }, LATE);
    expect(audio.played).toEqual(['instruction.check', 'phoneme.p', 'phoneme.ih', 'phoneme.n', 'phoneme.p', 'phoneme.ih', 'phoneme.n']);
    await user.click(screen.getByRole('button', { name: /hear the sounds again/i }));
    expect(audio.played.slice(7)).toEqual(['phoneme.p', 'phoneme.ih', 'phoneme.n']); // once, not twice
    expect(audio.played).not.toContain('word.pin');
    await user.click(screen.getByRole('button', { name: 'pin' }));
    expect(audio.played.at(-1)).toBe('word.pin');
  });
  it('a spoken item has shapes, never written words: a tap says the word and selects, Check answers (polish C4)', async () => {
    const { user, audio } = await renderApp(<PickStep rounds={[spoken]} instructionKey="instruction.check" />);
    expect(screen.queryByText('this')).toBeNull();
    await screen.findByRole('radio', { name: 'this' }, LATE);
    expect(audio.played).toContain('phoneme.dh');
    expect(audio.played).not.toContain('word.this');
    expect(screen.queryByRole('button', { name: /^hear (this|that|thin)$/i })).toBeNull(); // no separate ear to remember
    await user.click(screen.getByRole('radio', { name: 'that' }));
    expect(audio.played.at(-1)).toBe('word.that');
    await user.click(screen.getByRole('radio', { name: 'this' }));
    expect(audio.sfxPlayed).toEqual([]); // selecting is not answering
    await user.click(screen.getByRole('button', { name: /check/i }));
    expect(audio.sfxPlayed).toEqual(['right']);
    expect(screen.getByRole('radio', { name: 'this' })).toHaveClass('is-answer');
  });
  it('scores the first confirmed choice: a wrong Check is a miss even if the right shape was tapped before', async () => {
    const { user, audio } = await renderApp(<PickStep rounds={[spoken]} instructionKey="instruction.check" />);
    await user.click(await screen.findByRole('radio', { name: 'this' }, LATE));
    await user.click(screen.getByRole('radio', { name: 'thin' }));
    await user.click(screen.getByRole('button', { name: /check/i }));
    expect(audio.sfxPlayed).toEqual(['gentle']);
    expect(screen.getByRole('radio', { name: 'thin' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /check/i })).toBeDisabled(); // the missed choice is no longer selected
  });
});
