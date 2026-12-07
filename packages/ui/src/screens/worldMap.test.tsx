import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderApp } from '../test/harness';

type Seed = NonNullable<Parameters<typeof renderApp>[1]>['seed'];

async function onMap(seedProgress?: Seed) {
  const ctx = await renderApp(undefined, {
    seed: async (repo) => {
      await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' });
      if (seedProgress) await seedProgress(repo);
    },
  });
  await ctx.user.click(await screen.findByRole('button', { name: /ava/i }));
  return ctx;
}

describe('WorldMap', () => {
  it('shows one coral Play action for the next unit', async () => {
    await onMap();
    expect(await screen.findAllByRole('button', { name: /play s a t p/i })).toHaveLength(1);
  });
  it('switches level and shows that level\'s worlds', async () => {
    const { user } = await onMap();
    await user.click(await screen.findByRole('tab', { name: /advanced/i }));
    expect(screen.getByRole('heading', { name: /word builder castle/i })).toBeInTheDocument();
  });
  it('shows a calm done message once the daily goal is met', async () => {
    await onMap(async (repo) => {
      const p = await repo.progress('a');
      await repo.saveProgress({ ...p, lessonsByDay: { '2026-11-30': 1 } });
    });
    expect(await screen.findByText(/today's adventure is done/i)).toBeInTheDocument();
  });
  it('locked units are disabled and explain why', async () => {
    await onMap();
    const locked = await screen.findByRole('button', { name: /i n, opens after the one before/i });
    expect(locked).toBeDisabled();
  });
  it('level tabs are real tabs: roving tabindex and arrow keys select', async () => {
    const { user } = await onMap();
    const basic = await screen.findByRole('tab', { name: /basic/i });
    expect(basic).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: /intermediate/i })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', basic.id);
    basic.focus();
    await user.keyboard('{ArrowRight}');
    const inter = screen.getByRole('tab', { name: /intermediate/i });
    expect(inter).toHaveAttribute('aria-selected', 'true');
    expect(inter).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /advanced/i })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /basic/i })).toHaveAttribute('aria-selected', 'true');
  });
  it('routes Play to rest when the session is over, and extending needs the parent gate', async () => {
    const { user, store } = await onMap();
    await screen.findByRole('button', { name: /play s a t p/i });
    store.setState({ household: { ...store.getState().household, sessionMinutes: 10 }, sessionStartedAt: -10_000_000 });
    await user.click(screen.getByRole('button', { name: /play s a t p/i }));
    expect(await screen.findByRole('heading', { name: /time for a rest/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /allow more time/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(store.getState().screen.name).toBe('rest');
  });
  it('done units announce pluralised stars and show a star glyph', async () => {
    await onMap(async (repo) => {
      const p = await repo.progress('a');
      await repo.saveProgress({ ...p, unitResults: { 'w1-u01': { bestStars: 1, attempts: 2, masteredOn: null }, 'w1-u02': { bestStars: 2, attempts: 2, masteredOn: null } } });
    });
    expect(await screen.findByRole('button', { name: /1 star, play again/i })).toHaveTextContent('★');
    expect(screen.getByRole('button', { name: /2 stars, play again/i })).toHaveTextContent('★★');
  });
  it('a unit played once without a pass becomes the big Play again action and the next one stays locked', async () => {
    await onMap(async (repo) => {
      const p = await repo.progress('a');
      await repo.saveProgress({ ...p, unitResults: { 'w1-u01': { bestStars: 1, attempts: 1, masteredOn: null } } });
    });
    const again = await screen.findByRole('button', { name: /^play again s a t p, play once more to open the next one$/i }) // the visible "Play again" text is in the name (WCAG 2.5.3);
    expect(again).toHaveClass('btn--primary');
    expect(again).toHaveTextContent(/play again/i);
    expect(screen.getByText(/play once more to open the next one/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /i n, opens after the one before/i })).toBeDisabled();
    expect(screen.queryByText(/fail|wrong|try harder/i)).toBeNull();
  });
  it('speaks the existing next-lesson clip when the Play again button gets focus', async () => {
    const { audio } = await onMap(async (repo) => {
      const p = await repo.progress('a');
      await repo.saveProgress({ ...p, unitResults: { 'w1-u01': { bestStars: 1, attempts: 1, masteredOn: null } } });
    });
    (await screen.findByRole('button', { name: /play once more/i })).focus();
    expect(audio.played).toContain('instruction.label-next-lesson');
  });
  it('a mastered unit opens the next one', async () => {
    await onMap(async (repo) => {
      const p = await repo.progress('a');
      await repo.saveProgress({ ...p, unitResults: { 'w1-u01': { bestStars: 3, attempts: 1, masteredOn: '2026-11-02' } } });
    });
    expect(await screen.findByRole('button', { name: /play i n/i })).toBeInTheDocument();
  });
});
