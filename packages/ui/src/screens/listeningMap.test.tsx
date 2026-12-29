import { describe, expect, it } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import { renderApp } from '../test/harness';

type Seed = NonNullable<Parameters<typeof renderApp>[1]>['seed'];
const profile = { id: 'a', name: 'Ava', owlColour: 'mint' as const, level: 'basic' as const, createdAt: '2026-11-01' };

async function onMap(extra: object = {}, seedProgress?: Seed) {
  const ctx = await renderApp(undefined, {
    seed: async (repo) => { await repo.saveProfile({ ...profile, ...extra }); if (seedProgress) await seedProgress(repo); },
  });
  await ctx.user.click(await screen.findByRole('button', { name: /ava/i }));
  return ctx;
}

describe('the map with Listening Land', () => {
  it('a new Basic child (made in onboarding) starts in Listening Land: Rhyme time is the one Play button, World 1 waits, and "Skip to letters" is visible', async () => {
    const app = await renderApp();
    await app.user.click(await screen.findByRole('button', { name: /start my adventure/i }));
    expect(app.store.getState().profile?.listeningFirst).toBe(true);
    expect(await screen.findByRole('heading', { name: 'Listening Land' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^play/i })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /play rhyme time/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /s a t p, play listening land first, or skip to letters/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^skip to letters$/i })).toBeInTheDocument();
    // Listening Land comes before World 1 on the map.
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings.slice(0, 2)).toEqual(['Listening Land', 'Meadow of Sounds']);
  });
  it('"Skip to letters" opens World 1 for good (saved on the profile) and the skip button goes away', async () => {
    const app = await renderApp();
    await app.user.click(await screen.findByRole('button', { name: /start my adventure/i }));
    await app.user.click(await screen.findByRole('button', { name: /^skip to letters$/i }));
    expect(app.store.getState().profile?.listeningFirst).toBe(false);
    expect(await screen.findByRole('button', { name: /play s a t p/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^skip to letters$/i })).toBeNull();
    expect((await app.deps.repo.profiles())[0]?.listeningFirst).toBe(false);
    // Listening Land stays on the map as an optional place to play.
    expect(screen.getByRole('button', { name: /rhyme time, play when you like/i })).toBeEnabled();
  });
  it('Intermediate and Advanced children never start in Listening Land', async () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      const app = await renderApp();
      await app.user.click(await screen.findByRole('radio', { name: new RegExp(level, 'i') }));
      await app.user.click(screen.getByRole('button', { name: /start my adventure/i }));
      await screen.findByRole('tab', { name: /basic/i });
      expect(app.store.getState().profile?.listeningFirst).toBeUndefined();
      expect(screen.queryByRole('heading', { name: 'Listening Land' })).toBeNull();
      expect(screen.queryByRole('button', { name: /^skip to letters$/i })).toBeNull();
      await act(async () => { app.store.getState().switchProfile(); });
    }
  });
  it('an existing Basic child (a profile with no flag) is not sent back: World 1 is still the next lesson, Listening Land is optional, no skip banner', async () => {
    await onMap();
    expect(await screen.findAllByRole('button', { name: /play s a t p/i })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /rhyme time, play when you like/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /^skip to letters$/i })).toBeNull();
    // Later units unlock in order, as before.
    expect(screen.getByRole('button', { name: /i n, opens after the one before/i })).toBeDisabled();
  });
  it('an existing child far into the course keeps their next lesson and their stars', async () => {
    await onMap({}, async (repo) => {
      const p = await repo.progress('a');
      await repo.saveProgress({ ...p, unitResults: { 'w1-u01': { bestStars: 3, attempts: 1, masteredOn: '2026-11-02' }, 'w1-u02': { bestStars: 2, attempts: 1, masteredOn: '2026-11-03' } } });
    });
    expect(await screen.findByRole('button', { name: /play m d/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /s a t p, 3 stars, play again/i })).toBeInTheDocument();
  });
  it('Listening Land units show stars once played and the next one unlocks', async () => {
    await onMap({ listeningFirst: true }, async (repo) => {
      const p = await repo.progress('a');
      await repo.saveProgress({ ...p, unitResults: { 'w0-u01': { bestStars: 2, attempts: 1, masteredOn: '2026-11-02' } } });
    });
    const world = (await screen.findByRole('heading', { name: 'Listening Land' })).closest('section')!;
    expect(within(world).getByRole('button', { name: /rhyme time, 2 stars, play again/i })).toBeInTheDocument();
    expect(within(world).getByRole('button', { name: /clap the beats, your next lesson/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /play clap the beats/i })).toBeInTheDocument();
    expect(within(world).getByRole('button', { name: /sound talk, opens after the one before/i })).toBeDisabled();
  });
  it('finishing Listening Land opens World 1 without skipping, and the skip banner goes', async () => {
    await onMap({ listeningFirst: true }, async (repo) => {
      const p = await repo.progress('a');
      const results = Object.fromEntries(['w0-u01', 'w0-u02', 'w0-u03', 'w0-u04'].map((id) => [id, { bestStars: 3 as const, attempts: 1, masteredOn: '2026-11-02' }]));
      await repo.saveProgress({ ...p, unitResults: results });
    });
    expect(await screen.findByRole('button', { name: /play s a t p/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^skip to letters$/i })).toBeNull();
  });
});

describe('Listening Land in the sticker book and the grown-ups progress view', () => {
  const finished = (ids: string[]) => async (repo: Parameters<NonNullable<Seed>>[0]) => {
    const p = await repo.progress('a');
    await repo.saveProgress({
      ...p, stickers: ids,
      unitResults: Object.fromEntries(ids.map((id) => [id, { bestStars: 3 as const, attempts: 1, masteredOn: '2026-11-02' }])),
    });
  };
  it('the sticker book has a Listening Land page, with a sticker for each finished unit and no storybook to read', async () => {
    const app = await onMap({}, finished(['w0-u01', 'w0-u02', 'w0-u03', 'w0-u04']));
    await act(async () => { app.store.getState().go({ name: 'stickers' }); });
    const page = (await screen.findByRole('heading', { name: 'Listening Land' })).closest('section')!;
    expect(within(page).getByRole('img', { name: /sticker for rhyme time/i })).toBeInTheDocument();
    expect(within(page).getByRole('img', { name: /sticker for i spy/i })).toBeInTheDocument();
    expect(within(page).queryByRole('button', { name: /read/i })).toBeNull();
  });
  it('the grown-ups progress card counts Listening Land units like any world', async () => {
    const { ProgressTab } = await import('./parent/ProgressTab');
    const app = await renderApp(<ProgressTab />, { seed: async (repo) => { await repo.saveProfile({ ...profile, listeningFirst: true }); await finished(['w0-u01', 'w0-u02'])(repo); } });
    await act(() => app.store.getState().init());
    expect(await screen.findByText('Listening Land: 2 of 4 units')).toBeInTheDocument();
  });
});
