import { describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import type { PickRound } from '@phonix/core';
import { renderApp } from '../test/harness';
import { PickStep } from './PickStep';

type Patch = Record<string, unknown>;

async function intermediate(patch: Patch = {}) {
  const ctx = await renderApp(undefined, {
    seed: async (repo) => {
      await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'intermediate', createdAt: '2026-11-01' });
      await repo.saveProgress({ ...(await repo.progress('a')), ...patch });
    },
  });
  await ctx.user.click(await screen.findByRole('button', { name: /ava/i }));
  return ctx;
}

/** Visible text only: drops the screen-reader names that split digraphs carry. */
function seen(el: Element): string {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('.visually-hidden').forEach((n) => n.remove());
  return copy.textContent ?? '';
}

describe('split digraphs are never shown as "a_e" or "a e" (polish C1, C2)', () => {
  it('map: the Play button draws a_e and is named in a spoken-friendly way', async () => {
    await intermediate();
    const play = await screen.findByRole('button', { name: /^play a, consonant, e$/i });
    expect(play.querySelector('.split')).not.toBeNull();
    expect(seen(play)).not.toMatch(/_|a e/);
  });
  it('map: other nodes name split digraphs the spoken way in their aria labels (fix round 1)', async () => {
    await intermediate();
    expect(await screen.findByRole('button', { name: 'i, consonant, e, finish the one before first' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'e, consonant, e and open e, finish the one before first' })).toBeDisabled();
  });
  it('meet card: the a_e card is vowel, gap box, e with an arc, named "a, consonant, e"', async () => {
    const { store } = await intermediate();
    await act(() => store.getState().startLesson('w4-u01'));
    const lesson = store.getState().lesson;
    if (lesson?.step === 'warmup') await act(() => store.getState().advance());
    const card = await screen.findByRole('button', { name: 'Hear the sound a, consonant, e' });
    expect(card.querySelector('.split__gap')).not.toBeNull();
    expect(card.querySelector('.split__arc')).not.toBeNull();
    expect(seen(card)).toBe('ae');
    expect(seen(screen.getByRole('heading', { level: 1 }))).not.toContain('_');
  });
  it('sticker book: a split digraph sticker is drawn and named the spoken way', async () => {
    const { user } = await intermediate({ stickers: ['w4-u01'] });
    await user.click(screen.getByRole('button', { name: /stickers/i }));
    const sticker = screen.getByRole('img', { name: 'Sticker for a, consonant, e' });
    expect(sticker.querySelector('.split')).not.toBeNull();
    expect(seen(sticker)).not.toContain('_');
  });
  it('option tiles: a grapheme pick shows the drawing and is named by the spoken form', async () => {
    const round: PickRound = { itemId: 'g:a_e', prompt: 'phoneme.ay', options: ['a_e', 'ai', 'u_e-oo'], answer: 'a_e', display: 'grapheme' };
    await renderApp(<PickStep rounds={[round]} instructionKey="instruction.check" />);
    const tile = screen.getByRole('button', { name: 'a, consonant, e' });
    expect(tile.querySelector('.split')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'u, consonant, e' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'ai' })).toHaveTextContent('ai'));
  });
});
