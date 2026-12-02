import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { CHECK_SIZE, createRng, type HuntRound, type PickRound } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { renderApp } from '../test/harness';
import { GAMES } from '../games/registry';
import { LISTEN_ROUNDS, LISTEN_ROUNDS_SHORT } from '../games/GameHost';
import type { RhymeRound } from '../games/rhyme-time';
import { SAY_IT_MS } from '../components/useSayIt';
import { NEXT_DELAY_MS } from '../games/useRoundFlow';

type Opts = { shortLessons?: boolean; grownUpListening?: boolean };
async function open(unitId: string, opts: Opts = {}) {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01', shortLessons: false, ...opts }),
  });
  fireEvent.click(await screen.findByRole('button', { name: /ava/i }));
  await vi.waitFor(() => expect(app.store.getState().profile).not.toBeNull());
  await act(() => app.store.getState().startLesson(unitId));
  vi.useFakeTimers();
  return app;
}
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const unitOf = (id: string) => findUnit(id)!.unit;
const roundsFor = <R,>(unitId: string, seed: number, count: number): R[] => {
  const unit = unitOf(unitId);
  return GAMES[unit.games[0]].buildRounds(unit, { unitId, catalog: GRAPHEMES, rng: createRng(seed), taughtGraphemes: [], knownWords: [], level: 'basic', count }) as unknown as R[];
};
const ready = () => fireEvent.click(screen.getByRole('button', { name: /i am ready to play/i }));

/** Answers one Rhyme time round correctly, whichever kind it is. */
async function solveRhyme(r: RhymeRound) {
  if (r.kind === 'pair') fireEvent.click(screen.getByRole('button', { name: r.yes ? 'Yes' : 'No' }));
  else fireEvent.click(screen.getByRole('button', { name: r.answer }));
  await tick(NEXT_DELAY_MS + 50);
}

afterEach(() => { vi.useRealTimers(); });

describe('a Listening Land lesson on the map and in the lesson screen', () => {
  it.each([['w0-u01', 'rhyme'], ['w0-u02', 'beats'], ['w0-u03', 'blend'], ['w0-u04', 'spy']])('%s opens with the owl\'s spoken intro (no meet card, no letters), then "I am ready" starts its game', async (unitId, kind) => {
    const app = await open(unitId);
    await tick(0);
    expect(app.store.getState().lesson).toMatchObject({ unitId, step: 'meet', listen: { checkSize: CHECK_SIZE } });
    expect(app.audio.played).toEqual([`instruction.listen-intro-${kind}`]);
    expect(screen.queryByText(/i am ready to play/i)).not.toBeNull();
    expect(screen.queryByRole('button', { name: /next sound/i })).toBeNull();
    // Dots: intro, game, check. No speed, warm-up, hunt or second game.
    expect(screen.getByRole('list', { name: 'Step 1 of 3' })).toBeInTheDocument();
    // Basic is never asked to read: only the title and button labels are written.
    expect(document.querySelector('.listen-intro__text')).toBeNull();
    // The intro plays again on demand.
    app.audio.played.length = 0;
    fireEvent.click(screen.getByRole('button', { name: /hear it again/i }));
    expect(app.audio.played).toEqual([`instruction.listen-intro-${kind}`]);
    ready();
    await tick(0);
    expect(app.store.getState().lesson?.step).toBe('game1');
    expect(screen.getByRole('list', { name: 'Step 2 of 3' })).toBeInTheDocument();
  });

  it('preloads the intro, the game\'s lines, every pictured word and (Sound talk, I spy) the sounds it will say', async () => {
    for (const [id, expected] of [['w0-u01', ['instruction.listen-intro-rhyme', 'instruction.rhyme-do-these', 'word.cat', 'word.shell']],
      ['w0-u02', ['instruction.clap-beats', 'instruction.label-drum', 'word.butterfly']],
      ['w0-u03', ['instruction.sound-talk', 'phoneme.k', 'phoneme.ae', 'word.moon']],
      ['w0-u04', ['instruction.i-spy', 'phoneme.sh', 'phoneme.m', 'instruction.hunt-starts', 'word.ship']]] as const) {
      const app = await open(id);
      for (const key of expected) expect(app.audio.preloaded, `${id} ${key}`).toContain(key);
      cleanup();
      expect(app.audio.preloaded, id).toContain('instruction.check');
      vi.useRealTimers();
    }
  });

  it('a full lesson plays 6 rounds, a short one 4, and the check always 5', async () => {
    expect(await countDots('w0-u01', {})).toEqual({ game: LISTEN_ROUNDS, check: CHECK_SIZE });
    expect(await countDots('w0-u01', { shortLessons: true })).toEqual({ game: LISTEN_ROUNDS_SHORT, check: CHECK_SIZE });
    // Basic explorers get short lessons by default (an absent setting follows the level).
    expect(await countDots('w0-u01', { shortLessons: undefined })).toEqual({ game: LISTEN_ROUNDS_SHORT, check: CHECK_SIZE });
  });

  it('the check of 5 is scored like any unit: stars, a sticker and a finished world badge path, with no challenge word and no review items', async () => {
    const app = await open('w0-u01');
    ready(); await tick(0);
    for (const r of roundsFor<RhymeRound>('w0-u01', 1001, LISTEN_ROUNDS)) await solveRhyme(r);
    expect(app.store.getState().lesson?.step).toBe('check');
    const log = () => app.store.getState().lesson!.log;
    expect(log().every((e) => e.step === 'game1')).toBe(true); // game answers are practice
    await tick(0);
    for (const r of roundsFor<RhymeRound>('w0-u01', 1003, CHECK_SIZE)) await solveRhyme(r);
    await tick(50);
    const state = app.store.getState();
    expect(state.screen.name).toBe('reward');
    expect(state.lastResult).toMatchObject({ stars: 3, unitId: 'w0-u01', newSticker: true });
    expect(state.lastResult?.challenge).toBeUndefined();
    expect(state.progress?.unitResults['w0-u01']).toMatchObject({ bestStars: 3, attempts: 1 });
    expect(state.progress?.stickers).toContain('w0-u01');
    expect(state.progress?.srs).toEqual({});
    expect(state.progress?.wordsRead).toBe(0);
    expect(state.progress?.gamesPlayed).toEqual(['rhyme-time']);
    expect(screen.getByRole('heading', { name: /you finished rhyme time/i })).toBeInTheDocument();
  });

  it('wrong answers in the check lower the stars; "Do the check again" replays just the check', async () => {
    const app = await open('w0-u03');
    ready(); await tick(0);
    act(() => app.store.setState({ lesson: { ...app.store.getState().lesson!, step: 'check' } }));
    await tick(0);
    // Pick wrong pictures twice per round: the round is revealed and counts as wrong.
    const rounds = roundsFor<PickRound>('w0-u03', 1003, CHECK_SIZE);
    for (const r of rounds.slice(0, 3)) {
      const wrong = r.options.filter((o) => o !== r.answer);
      await tick(5000); // the sounds are said twice before the pictures appear
      for (const w of wrong) { fireEvent.click(screen.getByRole('button', { name: w })); await tick(1000); }
      await tick(3000);
    }
    for (const r of rounds.slice(3)) {
      await tick(5000);
      fireEvent.click(screen.getByRole('button', { name: r.answer }));
      await tick(NEXT_DELAY_MS + 50);
    }
    await tick(50);
    expect(app.store.getState().lastResult?.stars).toBe(1);
    await act(() => app.store.getState().redoCheck('w0-u03'));
    expect(app.store.getState().lesson).toMatchObject({ step: 'check', checkOnly: true, listen: { checkSize: CHECK_SIZE } });
  });
});

describe('I spy reuses the sound hunt, scored only in the check', () => {
  it('game answers are practice; the check logs its 5 answers and scores them', async () => {
    const app = await open('w0-u04');
    ready(); await tick(0);
    const click = async (r: HuntRound) => { fireEvent.click(screen.getByRole('button', { name: r.yes ? 'Yes' : 'No' })); await tick(NEXT_DELAY_MS + 3000); };
    for (const r of roundsFor<HuntRound>('w0-u04', 1001, LISTEN_ROUNDS)) await click(r);
    expect(app.store.getState().lesson?.step).toBe('check');
    expect(app.store.getState().lesson?.log.every((e) => e.step === 'game1')).toBe(true);
    await tick(0);
    for (const r of roundsFor<HuntRound>('w0-u04', 1003, CHECK_SIZE)) await click(r);
    await tick(50);
    expect(app.store.getState().lastResult).toMatchObject({ stars: 3, unitId: 'w0-u04' });
    expect(app.store.getState().progress?.gamesPlayed).toEqual(['i-spy']);
  });
  it('on screen it is pictures and Yes or No: the asked-about sound is said, never written, on Basic', async () => {
    await open('w0-u04');
    ready(); await tick(0);
    expect(document.querySelector('.hunt__question')).toBeNull();
    expect(document.querySelector('.hunt__picture')).not.toBeNull();
  });
});

async function countDots(unitId: string, opts: Opts) {
  cleanup();
  const app = await open(unitId, opts);
  ready(); await tick(0);
  const game = Number(/of (\d+)/.exec(screen.getByRole('list', { name: /^Round 1 of/ }).getAttribute('aria-label') ?? '')?.[1]);
  act(() => app.store.setState({ lesson: { ...app.store.getState().lesson!, step: 'check' } }));
  await tick(0);
  const check = Number(/of (\d+)/.exec(screen.getByRole('list', { name: /^Round 1 of/ }).getAttribute('aria-label') ?? '')?.[1]);
  vi.useRealTimers();
  return { game, check };
}

describe('Your turn, say it! after the word (grown-up is listening)', () => {
  it('in Rhyme time a right "which one rhymes" pick is followed by the child saying the rhyming word, with the grown-up strip; Said it moves on at once', async () => {
    const app = await open('w0-u01', { grownUpListening: true });
    ready(); await tick(0);
    const rounds = roundsFor<RhymeRound>('w0-u01', 1001, LISTEN_ROUNDS);
    for (const r of rounds.filter((x) => x.kind === 'pair')) await solveRhyme(r);
    const pick = rounds.find((x) => x.kind === 'pick')!;
    expect(screen.queryByText(/your turn/i)).toBeNull(); // not after yes/no rounds
    app.audio.played.length = 0;
    fireEvent.click(screen.getByRole('button', { name: pick.kind === 'pick' ? pick.answer : '' }));
    await tick(0);
    expect(screen.getByText(/your turn — say it!/i)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /for grown-ups/i })).toBeInTheDocument();
    expect(app.audio.played).toEqual([...(pick.kind === 'pick' ? [`word.${pick.target}`, `word.${pick.answer}`] : []), 'instruction.say-it']);
    fireEvent.click(screen.getByRole('button', { name: /said it/i }));
    await tick(NEXT_DELAY_MS + 50);
    expect(screen.queryByText(/your turn/i)).toBeNull();
    expect(app.store.getState().progress?.practise).toBeUndefined(); // nothing scored or recorded
  });
  it('"Try again" says the word again and waits again; with no tap it moves on by itself after SAY_IT_MS (never blocks)', async () => {
    const app = await open('w0-u01', { grownUpListening: true });
    ready(); await tick(0);
    const rounds = roundsFor<RhymeRound>('w0-u01', 1001, LISTEN_ROUNDS);
    for (const r of rounds.filter((x) => x.kind === 'pair')) await solveRhyme(r);
    const pick = rounds.find((x) => x.kind === 'pick')!;
    if (pick.kind !== 'pick') throw new Error('expected a pick');
    fireEvent.click(screen.getByRole('button', { name: pick.answer }));
    await tick(0);
    app.audio.played.length = 0;
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    await tick(0);
    expect(app.audio.played).toEqual([`word.${pick.answer}`]);
    expect(screen.getByText(/your turn — say it!/i)).toBeInTheDocument();
    await tick(SAY_IT_MS + NEXT_DELAY_MS + 100);
    expect(screen.queryByText(/your turn/i)).toBeNull();
  });
  it('in Sound talk the whole word is said and then the child says it; the check does not wait', async () => {
    const app = await open('w0-u03', { grownUpListening: true });
    ready(); await tick(0);
    const round = roundsFor<PickRound>('w0-u03', 1001, LISTEN_ROUNDS)[0]!;
    await tick(6000);
    app.audio.played.length = 0;
    fireEvent.click(screen.getByRole('button', { name: round.answer }));
    await tick(0);
    expect(app.audio.played).toEqual([`word.${round.answer}`, 'instruction.say-it']);
    expect(screen.getByText(/your turn — say it!/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /said it/i }));
    await tick(NEXT_DELAY_MS + 50);
    // The check: right answer, no turn.
    act(() => app.store.setState({ lesson: { ...app.store.getState().lesson!, step: 'check' } }));
    await tick(0);
    const check = roundsFor<PickRound>('w0-u03', 1003, CHECK_SIZE)[0]!;
    await tick(6000);
    fireEvent.click(screen.getByRole('button', { name: check.answer }));
    await tick(0);
    expect(screen.queryByText(/your turn/i)).toBeNull();
  });
  it('is off unless the setting is on', async () => {
    const app = await open('w0-u03');
    ready(); await tick(0);
    const round = roundsFor<PickRound>('w0-u03', 1001, LISTEN_ROUNDS)[0]!;
    await tick(6000);
    fireEvent.click(screen.getByRole('button', { name: round.answer }));
    await tick(0);
    expect(screen.queryByText(/your turn/i)).toBeNull();
    expect(app.audio.played).not.toContain('instruction.say-it');
  });
});
