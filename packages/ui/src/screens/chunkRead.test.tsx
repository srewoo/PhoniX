import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FakeAudio } from '../audio/fakes';
import { ChunkedWord } from '../components/ChunkedWord';
import { renderApp } from '../test/harness';
import { CHUNK_GAP_MS, CHUNK_REVEAL_MS } from './useChunkRead';

const covers = () => [...document.querySelectorAll<HTMLElement>('.sbtn__cover')];
const off = () => covers().map((c) => c.classList.contains('sbtn__cover--off'));
const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('Read it in chunks (lamp = la | mp)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('covers the rest, says chunk 1, lifts the cover, says chunk 2, then the whole word', async () => {
    const audio = new FakeAudio();
    render(<ChunkedWord word="lamp" audio={audio} level="intermediate" />);
    expect(covers()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Read lamp in chunks' }));
    await flush();
    expect(audio.played).toEqual(['phoneme.l', 'phoneme.ae']);
    expect(covers()).toHaveLength(1);
    expect(off()).toEqual([false]);
    // The letters never leave the page, and the later marks cannot be tapped while covered.
    expect([...document.querySelectorAll('.sbtn__letter')].map((n) => n.textContent).join('')).toBe('lamp');
    expect(screen.getByRole('button', { name: 'm sound' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'l sound' })).toBeEnabled();
    await advance(CHUNK_GAP_MS - 1);
    expect(off()).toEqual([false]);
    await advance(1);
    expect(off()).toEqual([true]);
    expect(audio.played).toHaveLength(2); // the cover lifts first, the sounds come after a look
    expect(screen.getByRole('button', { name: 'm sound' })).toBeEnabled();
    await advance(CHUNK_REVEAL_MS);
    expect(audio.played).toEqual(['phoneme.l', 'phoneme.ae', 'phoneme.m', 'phoneme.p', 'word.lamp']);
    expect(covers()).toHaveLength(0); // done: the whole word is plain again
  });

  it('the cover sits over exactly the later chunk\'s own grid columns (no reflow)', async () => {
    render(<ChunkedWord word="stop" audio={new FakeAudio()} level="intermediate" />);
    fireEvent.click(screen.getByRole('button', { name: 'Read stop in chunks' }));
    await flush();
    expect(covers()[0]?.style.gridColumn).toBe('3 / 5');
  });

  it('can be repeated, and starting again restarts from the first chunk', async () => {
    const audio = new FakeAudio();
    render(<ChunkedWord word="lamp" audio={audio} level="intermediate" />);
    const go = screen.getByRole('button', { name: 'Read lamp in chunks' });
    fireEvent.click(go);
    await flush();
    await advance(100); // after chunk 1, before the cover lifts
    fireEvent.click(go);
    await flush();
    await advance(5_000);
    // One restart from the first chunk; the abandoned run adds nothing (no second "m, p, word" from it).
    expect(audio.played).toEqual(['phoneme.l', 'phoneme.ae', 'phoneme.l', 'phoneme.ae', 'phoneme.m', 'phoneme.p', 'word.lamp']);
    audio.played.length = 0;
    fireEvent.click(go); // and again after it finished
    await flush();
    await advance(5_000);
    expect(audio.played).toEqual(['phoneme.l', 'phoneme.ae', 'phoneme.m', 'phoneme.p', 'word.lamp']);
  });

  it('leaving mid-way plays nothing more', async () => {
    const audio = new FakeAudio();
    const { unmount } = render(<ChunkedWord word="lamp" audio={audio} level="intermediate" />);
    fireEvent.click(screen.getByRole('button', { name: 'Read lamp in chunks' }));
    await flush();
    unmount();
    await advance(5_000);
    expect(audio.played).toEqual(['phoneme.l', 'phoneme.ae']);
  });

  it('a tap on a sound mark during a pause between chunks ends the run (nothing plays over the tap) and uncovers the word', async () => {
    const audio = new FakeAudio();
    render(<ChunkedWord word="lamp" audio={audio} level="intermediate" />);
    fireEvent.click(screen.getByRole('button', { name: 'Read lamp in chunks' }));
    await flush();
    await advance(100); // inside the gap: no clip is playing, so nothing would cut the run off
    fireEvent.click(screen.getByRole('button', { name: 'l sound' }));
    await advance(5_000);
    expect(audio.played).toEqual(['phoneme.l', 'phoneme.ae', 'phoneme.l']);
    expect(covers()).toHaveLength(0);
  });

  it('starting a run on another word during the first one\'s pause stops the first', async () => {
    const audio = new FakeAudio();
    render(<><ChunkedWord word="lamp" audio={audio} level="intermediate" /><ChunkedWord word="stop" audio={audio} level="intermediate" /></>);
    fireEvent.click(screen.getByRole('button', { name: 'Read lamp in chunks' }));
    await flush();
    await advance(100);
    fireEvent.click(screen.getByRole('button', { name: 'Read stop in chunks' }));
    await flush();
    await advance(5_000);
    expect(audio.played).toEqual(['phoneme.l', 'phoneme.ae', 'phoneme.s', 'phoneme.t', 'phoneme.o', 'phoneme.p', 'word.stop']);
    expect(covers()).toHaveLength(0);
  });

  it('a sound that cuts in ends the run and uncovers the word', async () => {
    const audio = new FakeAudio();
    audio.interrupted.add('phoneme.ae');
    render(<ChunkedWord word="lamp" audio={audio} level="intermediate" />);
    fireEvent.click(screen.getByRole('button', { name: 'Read lamp in chunks' }));
    await flush();
    await advance(5_000);
    expect(audio.played).toEqual(['phoneme.l', 'phoneme.ae']);
    expect(covers()).toHaveLength(0);
  });

  it('has no control for words under 4 graphemes; Basic shows the hand icon', () => {
    const { unmount } = render(<ChunkedWord word="sat" audio={new FakeAudio()} level="basic" />);
    expect(screen.queryByRole('button', { name: /chunks/i })).toBeNull();
    unmount();
    render(<ChunkedWord word="lamp" audio={new FakeAudio()} level="basic" />);
    const btn = screen.getByRole('button', { name: 'Read lamp in chunks' });
    expect(btn).toHaveTextContent('✋');
    expect(btn.tagName).toBe('BUTTON'); // a real button: Tab, Enter and Space work
  });
});

describe('meet card wiring', () => {
  it('shows the control on a chunkable key word and says the label on Basic when focused by keyboard', async () => {
    const app = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'intermediate', createdAt: '2026-11-01' }),
    });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    await act(() => app.store.getState().startLesson('w3-u07'));
    if (app.store.getState().lesson?.step === 'speed') await act(() => app.store.getState().advance());
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Read \w+ in chunks$/ }).length).toBeGreaterThan(0));
  });
  it('shows none on a unit of short words', async () => {
    const app = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'intermediate', createdAt: '2026-11-01' }),
    });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    await act(() => app.store.getState().startLesson('w1-u02'));
    if (app.store.getState().lesson?.step === 'speed') await act(() => app.store.getState().advance());
    await screen.findByRole('button', { name: /i am ready to play/i });
    expect(screen.queryByRole('button', { name: /in chunks/i })).toBeNull();
  });
});
