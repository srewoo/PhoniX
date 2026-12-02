import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createDiagnostics, fixedClock, MemoryKv, ProgressRepo, type PickRound } from '@phonix/core';
import { FakeAudio } from '../audio/fakes';
import { PROMPT_GAP_MS } from '../components/GameShell';
import { createAppStore } from '../state/appStore';
import { AppProvider } from '../state/AppProvider';
import { PickStep } from './PickStep';

const pin: PickRound = {
  itemId: 'w:pin', prompt: 'word.pin', options: ['pin', 'pan', 'ant'], answer: 'pin', display: 'picture',
  pictures: { pin: '📌', pan: '🍳', ant: '🐜' }, sounds: ['p', 'i', 'n'],
};
const cat: PickRound = { ...pin, itemId: 'w:cat', prompt: 'word.cat', options: ['cat', 'cap', 'cot'], answer: 'cat', pictures: { cat: '🐱', cap: '🧢', cot: '🛏️' }, sounds: ['k', 'a', 't'] };
const spoken: PickRound = { ...pin, itemId: 'w:this', display: 'spoken', pictures: undefined, options: ['this', 'that', 'thin'], answer: 'this', sounds: ['th-v', 'i', 's'] };
const word: PickRound = { itemId: 'w:ship', prompt: 'word.ship', options: ['ship', 'sip'], answer: 'ship', display: 'word', sounds: ['sh', 'i', 'p'] };
const SOUNDS = ['phoneme.p', 'phoneme.ih', 'phoneme.n'];

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const choice = (name: string) => screen.queryByRole('button', { name });

function setup(rounds: readonly PickRound[]) {
  const kv = new MemoryKv();
  const clock = fixedClock('2026-11-30', 1_000);
  const diagnostics = createDiagnostics(kv, clock);
  const audio = new FakeAudio();
  const deps = { repo: new ProgressRepo(kv, diagnostics), diagnostics, audio, clock, persistent: true, newId: () => 'p1' };
  const store = createAppStore(deps);
  const ui = (r: readonly PickRound[]) => <AppProvider deps={deps} store={store}><PickStep rounds={r} instructionKey="instruction.check" /></AppProvider>;
  const view = render(ui(rounds));
  return { audio, view, again: (r: readonly PickRound[]) => view.rerender(ui(r)) };
}

describe('blending by ear: sounds, pause, sounds again, then the choices', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('plays the sounds, waits ~700 ms, plays them again, and only then shows the choices', async () => {
    const { audio } = setup([pin]);
    await flush();
    expect(audio.played).toEqual(['instruction.check', ...SOUNDS]);
    expect(choice('pin')).toBeNull(); // not rendered for the eye or for screen readers while waiting
    expect(document.querySelector('[data-waiting]')).not.toBeNull(); // the layout slot is kept
    await advance(PROMPT_GAP_MS - 1);
    expect(audio.played).toEqual(['instruction.check', ...SOUNDS]);
    expect(choice('pin')).toBeNull();
    await advance(1);
    expect(audio.played).toEqual(['instruction.check', ...SOUNDS, ...SOUNDS]);
    expect(choice('pin')).toBeEnabled();
    expect(document.querySelector('[data-waiting]')).toBeNull();
    expect(audio.played).not.toContain('word.pin'); // the word is still only said after an answer
  });

  it('hides the shapes of a spoken round too', async () => {
    const { audio } = setup([spoken]);
    await flush();
    expect(screen.queryByRole('radio', { name: 'this' })).toBeNull();
    await advance(PROMPT_GAP_MS);
    expect(audio.played.filter((k) => k.startsWith('phoneme.'))).toHaveLength(6);
    expect(screen.getByRole('radio', { name: 'this' })).toBeEnabled();
  });

  it('"Hear the sounds again" waits for the choices, then plays the sounds once', async () => {
    const { audio } = setup([pin]);
    await flush();
    const again = screen.getByRole('button', { name: /hear the sounds again/i });
    expect(again).toBeDisabled();
    await advance(PROMPT_GAP_MS);
    expect(again).toBeEnabled();
    audio.played.length = 0;
    fireEvent.click(again);
    await flush();
    expect(audio.played).toEqual(SOUNDS);
  });

  it('a wrong answer replays the sounds once', async () => {
    const { audio } = setup([pin]);
    await advance(PROMPT_GAP_MS);
    audio.played.length = 0;
    fireEvent.click(screen.getByRole('button', { name: 'pan' }));
    await advance(1_000);
    expect(audio.sfxPlayed).toEqual(['gentle']);
    expect(audio.played).toEqual(SOUNDS);
    expect(choice('pin')).toBeEnabled();
  });

  it('leaving mid-pause plays nothing more', async () => {
    const { audio, view } = setup([pin]);
    await flush();
    view.unmount();
    await advance(5_000);
    expect(audio.played).toEqual(['instruction.check', ...SOUNDS]);
  });

  it('a new round mid-sequence cancels the old one: no stray second pass, and the old choices never show', async () => {
    const { audio, again } = setup([pin]);
    await flush();
    await advance(300);
    audio.played.length = 0;
    again([cat]);
    await flush();
    expect(audio.played).toEqual(['phoneme.k', 'phoneme.ae', 'phoneme.t']);
    expect(choice('pin')).toBeNull();
    expect(choice('cat')).toBeNull();
    await advance(PROMPT_GAP_MS - 1);
    expect(audio.played).toHaveLength(3); // the old round's second pass (due at 400 ms) never fires
    expect(choice('cat')).toBeNull();
    await advance(1);
    expect(audio.played).toEqual(['phoneme.k', 'phoneme.ae', 'phoneme.t', 'phoneme.k', 'phoneme.ae', 'phoneme.t']);
    expect(choice('cat')).toBeEnabled();
    expect(choice('pin')).toBeNull();
  });

  it('a tap that cuts the sounds short reveals the choices at once and nothing keeps playing', async () => {
    const { audio } = setup([pin]);
    audio.interrupted.add('phoneme.ih');
    await flush();
    expect(audio.played).toEqual(['instruction.check', 'phoneme.p', 'phoneme.ih']);
    expect(choice('pin')).toBeEnabled();
    await advance(5_000);
    expect(audio.played).toHaveLength(3);
  });

  it('rounds that are not blended by ear show their choices at once and play the prompt once', async () => {
    const { audio } = setup([word]);
    await flush();
    expect(screen.getByRole('button', { name: 'ship' })).toBeEnabled();
    await advance(5_000);
    expect(audio.played).toEqual(['instruction.check', 'word.ship']);
  });
});

describe('blending by ear in the lesson steps (warm-up)', () => {
  it('the warm-up uses the same path (real timers)', async () => {
    const { renderApp } = await import('../test/harness');
    const app = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' }),
    });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    act(() => app.store.setState({
      lesson: { unitId: 'w1-u02', step: 'warmup', warmup: [pin], meaning: [], check: [], log: [], startedAt: 1_000 }, screen: { name: 'lesson' },
    }));
    expect(screen.queryByRole('button', { name: 'pin' })).toBeNull();
    expect(await screen.findByRole('button', { name: 'pin' }, { timeout: 4000 })).toBeEnabled();
    expect(app.audio.played.filter((k) => k.startsWith('phoneme.'))).toHaveLength(6);
  });
});
