import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import type { PickRound } from '@phonix/core';
import { renderApp } from '../test/harness';
import { PickStep } from './PickStep';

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
