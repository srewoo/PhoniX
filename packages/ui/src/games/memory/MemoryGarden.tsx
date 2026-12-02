import { useEffect, useMemo, useRef, useState } from 'react';
import { wordAudioKey, type MemoryBoard } from '@phonix/core';
import { Button } from '../../components/Button';
import { Picture } from '../../components/Picture';
import { useApp, useDeps } from '../../state/AppProvider';
import { flip, isFinished, memoryWords, newBoard, settle, uniqueWordCount, type Card, type MemoryState } from './memoryLogic';
import './MemoryGarden.css';

const MIN_PAIRS = 3;
const SETTLE_MS = 900;

function cardName(c: Card, up: boolean, matched: boolean): string {
  if (!up) return `Card ${c.id + 1}, face down`;
  return `${c.face === 'word' ? 'Word' : 'Picture of'}${c.face === 'word' ? ': ' : ' '}${c.word}${matched ? ', matched' : ''}`;
}

function Notice({ children }: { readonly children: string }) {
  const go = useApp((s) => s.go);
  return (
    <main className="screen screen--centre">
      <h1>Owl's Memory Garden</h1>
      <p>{children}</p>
      <Button variant="primary" onClick={() => go({ name: 'map' })}>Back to the map</Button>
    </main>
  );
}

const fromSaved = (b: MemoryBoard): MemoryState => ({ cards: b.cards, flipped: [], matched: {}, players: b.players, turn: 0, scores: [0, 0] });

export function MemoryGarden() {
  const { audio, clock } = useDeps();
  const progress = useApp((s) => s.progress);
  const saved = useApp((s) => s.memory);
  const go = useApp((s) => s.go);
  const startMemory = useApp((s) => s.startMemory);
  const finishMemory = useApp((s) => s.finishMemory);
  const words = useMemo(() => (progress ? memoryWords(progress) : []), [progress]);
  // Today's board, dealt earlier and not finished, comes back as it was laid out: one board per day (spec section 6).
  const [state, setState] = useState<MemoryState | null>(() =>
    saved && saved.day === clock.today() && !saved.finished ? fromSaved(saved) : null);
  const finishedRef = useRef(false);
  const flippedCount = state?.flipped.length ?? 0;

  useEffect(() => {
    if (flippedCount !== 2) return;
    const t = setTimeout(() => setState((s) => (s ? settle(s) : s)), SETTLE_MS);
    return () => clearTimeout(t);
  }, [flippedCount, state?.turn]);
  const done = state ? isFinished(state) : false;
  useEffect(() => {
    if (!done || finishedRef.current) return;
    finishedRef.current = true;
    audio.sfx('done');
    void finishMemory();
  }, [done, audio, finishMemory]);

  if (!state && progress?.memoryPlayedOn === clock.today()) return <Notice>You have already played today. Come back tomorrow for a new garden.</Notice>;
  if (!state && uniqueWordCount(words) < MIN_PAIRS) {
    return <Notice>Finish a few more lessons with pictures and the garden will fill with cards to match.</Notice>;
  }
  if (!state) {
    const start = (players: 1 | 2) => {
      const board = newBoard(words, players, clock.now());
      setState(board);
      void startMemory({ players, cards: board.cards });
    };
    return (
      <main className="screen screen--centre">
        <h1>Owl's Memory Garden</h1>
        <p>Match each word with its picture.</p>
        <div className="row">
          <Button variant="primary" onClick={() => start(1)}>Play on my own</Button>
          <Button variant="soft" onClick={() => start(2)}>Play together (2 players)</Button>
        </div>
      </main>
    );
  }

  const tap = (id: number) => {
    const card = state.cards[id];
    const next = flip(state, id);
    if (next === state) return;
    if (card?.face === 'word') void audio.play(wordAudioKey(card.word));
    setState(next);
  };

  return (
    <main className="screen memory">
      <header className="row">
        {state.players === 2 && <p aria-live="polite">Player {state.turn + 1}'s turn. Scores: {state.scores[0]} and {state.scores[1]}</p>}
        <Button variant="quiet" size="md" onClick={() => go({ name: 'map' })}>Back to the map</Button>
      </header>
      <div className="memory__grid">
        {state.cards.map((c) => {
          const matched = state.matched[c.id] !== undefined;
          const up = matched || state.flipped.includes(c.id);
          return (
            <button key={c.id} className={`memory__card ${up ? 'is-up' : ''} ${matched ? 'is-matched' : ''}`} onClick={() => tap(c.id)}
              disabled={matched} aria-label={cardName(c, up, matched)}>
              {up ? (c.face === 'picture' ? <Picture emoji={c.label} /> : c.label) : ''}{matched && <span className="memory__tick" aria-hidden="true"> ✓</span>}
            </button>
          );
        })}
      </div>
      {done && <p role="status">All matched. Lovely remembering!</p>}
    </main>
  );
}
