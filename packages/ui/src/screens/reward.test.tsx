import { describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { emptyProgress } from '@phonix/core';
import { renderApp } from '../test/harness';

describe('Reward screen speaks what was earned (voice-first Basic)', () => {
  it('says the sticker and the new owl item, and the map button has an icon', async () => {
    const app = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' }),
    });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    act(() => app.store.setState({
      lastResult: { unitId: 'w1-u01', progress: emptyProgress('a'), stars: 3, newSticker: true, newOwlItems: ['scarf-mint'], newBadges: [] },
      screen: { name: 'reward' },
    }));
    await waitFor(() => expect(app.audio.played).toEqual(expect.arrayContaining(['praise.8', 'instruction.reward-sticker', 'instruction.reward-owl'])));
    expect(app.audio.played).not.toContain('instruction.reward-badge');
    expect(screen.getByRole('button', { name: /back to the map/i })).toHaveTextContent('🗺');
  });
});
