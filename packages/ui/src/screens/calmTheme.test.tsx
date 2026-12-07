import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { emptyProgress } from '@phonix/core';
import { renderApp } from '../test/harness';

type Level = 'basic' | 'advanced';
type Theme = 'playful' | 'calm';

async function signIn(level: Level, theme?: Theme) {
  const app = await renderApp(undefined, {
    seed: async (repo) => {
      await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01', ...(theme ? { theme } : {}) });
      const p = await repo.progress('a');
      await repo.saveProgress({ ...p, lessonsByDay: { '2026-11-30': 1 } });
    },
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  return app;
}

describe('calm theme wording', () => {
  it('map: Advanced gets plain wording and a Progress button', async () => {
    await signIn('advanced');
    expect(await screen.findByText('Done for today. Nice work.')).toBeInTheDocument();
    expect(screen.queryByText(/owl is proud/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Progress' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Stickers' })).toBeNull();
    expect(screen.getByRole('button', { name: /^garden \(/i })).toBeInTheDocument();
  });
  it('map: a grown-up can choose the calm theme for a Basic child', async () => {
    await signIn('basic', 'calm');
    expect(await screen.findByText('Done for today. Nice work.')).toBeInTheDocument();
  });
  it('map: a grown-up choice of playful wins over the Advanced default', async () => {
    await signIn('advanced', 'playful');
    expect(await screen.findByText(/your owl is proud of you/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stickers' })).toBeInTheDocument();
  });
  it('reward: calm wording for the owl and the new sticker, playful otherwise', async () => {
    const calm = await signIn('advanced');
    act(() => calm.store.setState({
      lastResult: { unitId: 'w7-u01', progress: emptyProgress('a'), stars: 3, newSticker: true, newOwlItems: [], newBadges: [] },
      screen: { name: 'reward' },
    }));
    expect(await screen.findByRole('img', { name: 'Well done' })).toBeInTheDocument();
    expect(screen.getByText('A new sticker was added to your progress.')).toBeInTheDocument();
    expect(screen.queryByText(/sticker book/i)).toBeNull();
  });
  it('reward: playful keeps the owl wording', async () => {
    const app = await signIn('basic');
    act(() => app.store.setState({
      lastResult: { unitId: 'w1-u01', progress: emptyProgress('a'), stars: 3, newSticker: true, newOwlItems: [], newBadges: [] },
      screen: { name: 'reward' },
    }));
    expect(await screen.findByRole('img', { name: 'Your owl is happy' })).toBeInTheDocument();
    expect(screen.getByText('A new sticker is in your sticker book.')).toBeInTheDocument();
  });
  it('sticker book and rest screen use calm wording', async () => {
    const app = await signIn('advanced');
    act(() => app.store.setState({ screen: { name: 'stickers' } }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Your progress' })).toBeInTheDocument();
    act(() => app.store.setState({ screen: { name: 'rest' } }));
    expect(await screen.findByText('Good work today. Your progress is saved.')).toBeInTheDocument();
  });
});
