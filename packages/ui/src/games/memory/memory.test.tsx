import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { emptyProgress, wordAudioKey } from '@phonix/core';
import { allUnits } from '@phonix/content';
import { renderApp } from '../../test/harness';
import { flip, isFinished, memoryWords, newBoard, settle, uniqueWordCount, uniqueWords } from './memoryLogic';

const words = ['cat', 'dog', 'sun', 'hat', 'pig', 'bus'].map((text, i) => ({ text, graphemes: text.split(''), picture: String(i) }));

describe('memory logic', () => {
  it('dedupes words that share a picture or a text', () => {
    const dup = [...words, { text: 'hen', graphemes: ['h', 'e', 'n'], picture: 'X' }, { text: 'chicken', graphemes: ['c'], picture: 'X' }, { text: 'cat', graphemes: ['c'], picture: 'Y' }];
    expect(uniqueWords(dup).map((w) => w.text)).toEqual(['cat', 'dog', 'sun', 'hat', 'pig', 'bus', 'hen']);
    expect(uniqueWordCount([dup[6]!, dup[7]!, dup[8]!])).toBe(2);
    const board = newBoard(dup, 1, 3, 7);
    const pics = board.cards.filter((c) => c.face === 'picture').map((c) => c.label);
    expect(new Set(pics).size).toBe(pics.length);
  });
  it('honours the pairs argument', () => {
    expect(newBoard(words, 1, 1, 3).cards).toHaveLength(6);
    expect(newBoard(words.slice(0, 4), 1, 1).cards).toHaveLength(8);
  });
  it('ignores flipping a matched card', () => {
    let s = newBoard(words, 1, 1);
    const [a, b] = s.cards.filter((c) => c.pair === 0);
    s = flip(flip(s, a!.id), b!.id);
    expect(flip(s, a!.id)).toBe(s);
  });
  it('lays out a word card and a picture card per pair', () => {
    const s = newBoard(words, 1, 1);
    expect(s.cards).toHaveLength(12);
    expect(s.cards.filter((c) => c.face === 'word')).toHaveLength(6);
  });
  it('scores a match for the current player and keeps the turn', () => {
    let s = newBoard(words, 2, 1);
    const [a, b] = s.cards.filter((c) => c.pair === 0);
    s = flip(flip(s, a!.id), b!.id);
    expect(s.scores).toEqual([1, 0]);
    expect(s.turn).toBe(0);
    expect(s.flipped).toEqual([]);
  });
  it('a miss flips back on settle and passes the turn with two players', () => {
    let s = newBoard(words, 2, 1);
    const a = s.cards.find((c) => c.pair === 0)!;
    const b = s.cards.find((c) => c.pair === 1)!;
    s = flip(flip(s, a.id), b.id);
    expect(s.flipped).toHaveLength(2);
    expect(flip(s, s.cards.find((c) => c.pair === 2)!.id).flipped).toHaveLength(2);
    s = settle(s);
    expect(s.flipped).toEqual([]);
    expect(s.turn).toBe(1);
  });
  it('keeps the turn on a miss with one player', () => {
    let s = newBoard(words, 1, 1);
    s = flip(flip(s, s.cards.find((c) => c.pair === 0)!.id), s.cards.find((c) => c.pair === 1)!.id);
    expect(settle(s).turn).toBe(0);
  });
  it('finishes when every pair is matched', () => {
    let s = newBoard(words, 1, 1);
    for (let p = 0; p < 6; p++) s.cards.filter((c) => c.pair === p).forEach((c) => { s = flip(s, c.id); });
    expect(isFinished(s)).toBe(true);
  });
  it('only uses words from units the child has played', () => {
    expect(memoryWords(emptyProgress('p1'))).toEqual([]);
    const first = allUnits().find((r) => r.unit.words.some((w) => w.picture))!.unit;
    const p = { ...emptyProgress('p1'), unitResults: { [first.id]: { bestStars: 3 as const, attempts: 1, masteredOn: null } } };
    const got = memoryWords(p);
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((w) => w.picture && first.words.some((x) => x.text === w.text))).toBe(true);
    expect(uniqueWordCount(got)).toBeLessThanOrEqual(got.length);
  });
});

async function openGarden(opts: { played?: boolean; units?: number } = {}) {
  const ctx = await renderApp(undefined, {
    seed: async (repo) => {
      await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' });
      const p = await repo.progress('a');
      const unitResults = Object.fromEntries(allUnits().slice(0, opts.units ?? 6).map((r) => [r.unit.id, { bestStars: 3 as const, attempts: 1, masteredOn: null }]));
      await repo.saveProgress({ ...p, unitResults, lessonsByDay: { '2026-11-30': 1 }, memoryPlayedOn: opts.played ? '2026-11-30' : null });
    },
  });
  await ctx.user.click(await screen.findByRole('button', { name: /ava/i }));
  act(() => ctx.store.getState().go({ name: 'memory' }));
  return ctx;
}

describe('MemoryGarden', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it('shows the empty state with fewer than 3 words', async () => {
    const { store } = await renderApp(undefined, {
      seed: async (repo) => { await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' }); },
    });
    await (await import('@testing-library/user-event')).default.click(await screen.findByRole('button', { name: /ava/i }));
    act(() => store.getState().go({ name: 'memory' }));
    expect(await screen.findByText(/finish a few more lessons/i)).toBeInTheDocument();
  });
  it('blocks a second board on the same day', async () => {
    await openGarden({ played: true });
    expect(await screen.findByText(/already played today/i)).toBeInTheDocument();
  });
  it('records the day when the board is dealt, then saves the finished board once', async () => {
    const { user, store, deps } = await openGarden();
    const board = newBoard(memoryWords(store.getState().progress!), 1, 1_000);
    await user.click(await screen.findByRole('button', { name: /play on my own/i }));
    expect(screen.getAllByRole('button', { name: /card \d+, face down/i }).length).toBeGreaterThanOrEqual(6);
    await waitFor(() => expect(store.getState().progress?.memoryPlayedOn).toBe('2026-11-30'));
    expect((await deps.repo.progress('a')).memoryPlayedOn).toBe('2026-11-30');
    const save = vi.spyOn(deps.repo, 'saveMemoryBoard');
    for (let pair = 0; pair < board.cards.length / 2; pair++) {
      for (const c of board.cards.filter((x) => x.pair === pair)) await user.click(screen.getByRole('button', { name: `Card ${c.id + 1}, face down` }));
    }
    expect(await screen.findByRole('status')).toHaveTextContent(/lovely remembering/i);
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(await deps.repo.memoryBoard('a')).toMatchObject({ finished: true });
  });
  it('a child who leaves and comes back the same day gets the same board, never a fresh one', async () => {
    const { user, store } = await openGarden();
    await user.click(await screen.findByRole('button', { name: /play on my own/i }));
    await waitFor(() => expect(store.getState().memory).not.toBeNull());
    const dealt = store.getState().memory!.cards;
    await user.click(screen.getByRole('button', { name: /back to the map/i }));
    await user.click(await screen.findByRole('button', { name: /memory garden/i }));
    expect(screen.queryByRole('button', { name: /play on my own/i })).toBeNull();
    expect(screen.getAllByRole('button', { name: /card \d+, face down/i })).toHaveLength(dealt.length);
    expect(store.getState().memory!.cards).toEqual(dealt);
  });
  it('a finished board shows the come back tomorrow notice', async () => {
    const { user, store } = await openGarden();
    await user.click(await screen.findByRole('button', { name: /play on my own/i }));
    await waitFor(() => expect(store.getState().memory).not.toBeNull());
    await act(async () => { await store.getState().finishMemory(); });
    act(() => store.getState().go({ name: 'map' }));
    expect(screen.queryByRole('button', { name: /memory garden/i })).toBeNull();
    act(() => store.getState().go({ name: 'memory' }));
    expect(await screen.findByText(/already played today/i)).toBeInTheDocument();
  });
  it('shows whose turn it is and passes it after a miss', async () => {
    const { user, store } = await openGarden();
    await user.click(await screen.findByRole('button', { name: /play together/i }));
    expect(screen.getByText(/player 1's turn/i)).toBeInTheDocument();
    const board = newBoard(memoryWords(store.getState().progress!), 2, 1_000);
    const a = board.cards.find((c) => c.pair === 0)!;
    const b = board.cards.find((c) => c.pair === 1)!;
    await user.click(screen.getByRole('button', { name: `Card ${a.id + 1}, face down` }));
    await user.click(screen.getByRole('button', { name: `Card ${b.id + 1}, face down` }));
    expect(await screen.findByText(/player 2's turn/i, undefined, { timeout: 2000 })).toBeInTheDocument();
  });
  it('clears the settle timer when unmounted mid-mismatch', async () => {
    const { user, store } = await openGarden();
    await user.click(await screen.findByRole('button', { name: /play on my own/i }));
    const board = newBoard(memoryWords(store.getState().progress!), 1, 1_000);
    const a = board.cards.find((c) => c.pair === 0)!;
    const b = board.cards.find((c) => c.pair === 1)!;
    const set = vi.spyOn(globalThis, 'setTimeout');
    await user.click(screen.getByRole('button', { name: `Card ${a.id + 1}, face down` }));
    await user.click(screen.getByRole('button', { name: `Card ${b.id + 1}, face down` }));
    const settleCall = set.mock.calls.findIndex((c) => c[1] === 900);
    expect(settleCall).toBeGreaterThanOrEqual(0);
    const id = set.mock.results[settleCall]!.value;
    const clear = vi.spyOn(globalThis, 'clearTimeout');
    cleanup();
    expect(clear).toHaveBeenCalledWith(id);
  });
  it('ignores a third flip, plays the word audio, and finishes once across rerenders', async () => {
    const { user, store, audio, deps } = await openGarden();
    await user.click(await screen.findByRole('button', { name: /play on my own/i }));
    const board = newBoard(memoryWords(store.getState().progress!), 1, 1_000);
    const w0 = board.cards.find((c) => c.pair === 0 && c.face === 'word')!;
    const b1 = board.cards.find((c) => c.pair === 1)!;
    const c2 = board.cards.find((c) => c.pair === 2)!;
    await user.click(screen.getByRole('button', { name: `Card ${w0.id + 1}, face down` }));
    expect(audio.played).toContain(wordAudioKey(w0.word));
    await user.click(screen.getByRole('button', { name: `Card ${b1.id + 1}, face down` }));
    await user.click(screen.getByRole('button', { name: `Card ${c2.id + 1}, face down` }));
    expect(screen.getByRole('button', { name: `Card ${c2.id + 1}, face down` })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: /^(Word|Picture)/ })).toBeNull(), { timeout: 2000 });
    const save = vi.spyOn(deps.repo, 'saveMemoryBoard');
    for (let pair = 0; pair < board.cards.length / 2; pair++) {
      for (const c of board.cards.filter((x) => x.pair === pair)) await user.click(screen.getByRole('button', { name: `Card ${c.id + 1}, face down` }));
    }
    await waitFor(() => expect(store.getState().memory?.finished).toBe(true));
    const before = store.getState().progress!;
    act(() => store.setState({ progress: { ...before } }));
    await waitFor(() => expect(store.getState().progress).not.toBe(before));
    expect(save).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('button', { name: /matched$/ }).length).toBe(board.cards.length);
    const playedBefore = audio.played.length;
    await user.click(screen.getByRole('button', { name: `Word: ${w0.word}, matched` }));
    expect(audio.played).toHaveLength(playedBefore);
  });
});
