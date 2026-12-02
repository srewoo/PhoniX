import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderApp } from '../test/harness';

describe('voice-first Basic: storybook and onboarding', () => {
  it('storybook controls have icons and say their label on keyboard focus', async () => {
    const app = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' }),
    });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    act(() => app.store.getState().go({ name: 'story', worldId: 1 }));
    const next = await screen.findByRole('button', { name: 'Next page' });
    expect(next).toHaveTextContent('➡️');
    expect(screen.getByRole('button', { name: 'Read this page to me' })).toHaveTextContent('🔊');
    act(() => next.focus());
    expect(app.audio.played.at(-1)).toBe('instruction.label-next-page');
  });
  it('onboarding says the owl a non-reader picked and the start button has an icon', async () => {
    const app = await renderApp();
    const mint = await screen.findByRole('radio', { name: /mint owl/i });
    fireEvent.click(mint);
    expect(app.audio.played.at(-1)).toBe('instruction.owl-mint');
    expect(screen.getByRole('button', { name: /start my adventure/i })).toHaveTextContent('▶');
  });
});
