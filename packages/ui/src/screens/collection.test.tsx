import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderApp } from '../test/harness';

async function withProgress(patch: Record<string, unknown>) {
  const ctx = await renderApp(undefined, {
    seed: async (repo) => {
      await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' });
      await repo.saveProgress({ ...(await repo.progress('a')), ...patch });
    },
  });
  await ctx.user.click(await screen.findByRole('button', { name: /ava/i }));
  return ctx;
}

describe('collection screens', () => {
  it('garden shows a plant per day and positive run text', async () => {
    const { user } = await withProgress({ playDays: ['2026-11-29', '2026-11-30'] });
    await user.click(screen.getByRole('button', { name: /garden/i }));
    expect(screen.getAllByRole('listitem', { name: /plant from/i })).toHaveLength(2);
    expect(screen.getByText(/2 days in a row/i)).toBeInTheDocument();
  });
  it('wardrobe shows locked items with the stars needed and equips unlocked ones', async () => {
    const { user, store } = await withProgress({ owlItems: ['scarf-mint'] });
    store.getState().go({ name: 'wardrobe' });
    expect(await screen.findByText(/acorn hat: 15 stars/i)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /mint scarf/i }));
    expect(store.getState().progress?.equipped).toEqual(['scarf-mint']);
  });
  it('sticker book shows earned stickers and an empty state message', async () => {
    const { user } = await withProgress({ stickers: ['w1-u01'] });
    await user.click(screen.getByRole('button', { name: /stickers/i }));
    expect(screen.getByRole('img', { name: /sticker for s a t p/i })).toBeInTheDocument();
    expect(screen.getAllByText(/not yet/i).length).toBeGreaterThan(0);
  });
  it('storybook words play word audio and the page can be read aloud', async () => {
    const { user, store, audio } = await withProgress({});
    store.getState().go({ name: 'story', worldId: 1 });
    await user.click(await screen.findByRole('button', { name: /read this page to me/i }));
    expect(audio.played).toContain('story.w1.p0');
    const word = document.querySelector('.story__word') as HTMLButtonElement;
    await user.click(word);
    expect(audio.played.some((k) => k.startsWith('word.'))).toBe(true);
  });
  it('storybook keeps capital letters and full stops on the page but plays the plain word', async () => {
    const { user, store, audio } = await withProgress({});
    store.getState().go({ name: 'story', worldId: 1 });
    const tip = await screen.findByRole('button', { name: 'Tip' });
    expect(tip).toHaveTextContent('Tip');
    expect(screen.getByRole('button', { name: 'big' })).toHaveTextContent('big.');
    await user.click(tip);
    expect(audio.played.at(-1)).toBe('word.tip');
  });
  it('placement ends after two misses and onboarding starts at the suggested level', async () => {
    const { user, store } = await renderApp();
    await user.click(await screen.findByRole('button', { name: /sound check/i }));
    for (let i = 0; i < 2; i += 1) {
      await screen.findByRole('button', { name: /hear the sound/i });
      const options = Array.from(document.querySelectorAll<HTMLButtonElement>('.options__item'));
      // The first probe is "m": any option whose text is not "m" is a miss.
      const wrong = options.find((o) => o.textContent !== 'm') ?? options[0]!;
      await user.click(wrong);
    }
    expect(await screen.findByRole('heading', { name: /thank you for listening/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /use basic/i }));
    expect(store.getState().suggestedLevel).toBe('basic');
    expect(await screen.findByRole('radio', { name: /basic/i })).toBeChecked();
  });
  it('locked wardrobe items have no checkbox', async () => {
    const { store } = await withProgress({ owlItems: ['scarf-mint'] });
    store.getState().go({ name: 'wardrobe' });
    await screen.findByText(/acorn hat: 15 stars/i);
    expect(screen.queryByRole('checkbox', { name: /acorn hat/i })).toBeNull();
  });
  it('hides the storybook button for an incomplete world', async () => {
    const { user } = await withProgress({});
    await user.click(screen.getByRole('button', { name: /stickers/i }));
    expect(screen.queryByRole('button', { name: /^read /i })).toBeNull();
  });
  it('clears the suggested level once a profile is created', async () => {
    const { user, store } = await renderApp();
    store.getState().setSuggestedLevel('advanced');
    await user.click(await screen.findByRole('button', { name: /start my adventure/i }));
    await screen.findByRole('button', { name: /garden/i });
    expect(store.getState().suggestedLevel).toBeNull();
  });
});
