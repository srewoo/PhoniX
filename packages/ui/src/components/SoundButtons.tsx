import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { graphemeAudioKey, graphemeName, letterLayout, wordAudioKey, type LetterCell } from '@phonix/core';
import { GRAPHEMES, wordGraphemes } from '@phonix/content';
import type { AudioPort } from '../audio/types';
import { stopChunkRun } from '../screens/chunkRuns';
import './SoundButtons.css';

interface Props {
  /** The written word ("chip"). */
  readonly word: string;
  /** Grapheme ids, one mark each. Defaults to the curriculum's breakdown of `word`; no breakdown means plain text. */
  readonly graphemes?: readonly string[];
  /**
   * With `audio` every mark is a real button that plays its sound, and tapping the word plays the whole word.
   * Without it the marks are decoration only (aria-hidden), for places where the word is itself a tap target.
   */
  readonly audio?: AudioPort;
  /**
   * Grapheme ids to show in the focus colour (the unit being learned). Matched by grapheme, never by substring, so the
   * "s" of an "s" unit stays plain in "ship"; both halves of a split digraph (a_e) are coloured.
   */
  readonly focus?: readonly string[];
  /**
   * Read-in-chunks cover: the word's graphemes in order as chunk lengths (st|op is [2, 2]) and how many chunks are
   * uncovered so far. Later chunks sit behind a card that fills their own grid columns, so the word never reflows.
   */
  readonly chunks?: readonly number[];
  readonly shown?: number;
  readonly className?: string;
}

/** Words with more cells than this give the marks less minimum width, so they still fit a narrow screen. */
const LONG_WORD = 5;
/** How long a tapped mark stays lit. */
const LIT_MS = 450;

interface Mark {
  /** Grapheme index this mark stands for. */
  readonly index: number;
  readonly kind: 'dot' | 'dash' | 'arc';
  readonly column: string;
  readonly row: 2 | 3;
  /** First letter cell (0-based) the mark sits under. */
  readonly start: number;
}

/** One mark per grapheme: a dot under one letter, a dash under several, an arc joining a split digraph (as LetterRow does). */
function marksFor(cells: readonly LetterCell[]): Mark[] {
  const marks: Mark[] = [];
  cells.forEach((cell, c) => {
    if (cell.part === 'split-head') {
      const tail = cells.findIndex((t, i) => i > c && t.part === 'split-tail' && t.grapheme === cell.grapheme);
      if (tail > c) marks.push({ index: cell.grapheme, kind: 'arc', column: `${c + 1} / ${tail + 2}`, row: 3, start: c });
    } else if (cell.part === 'whole') {
      marks.push({ index: cell.grapheme, kind: cell.text.length > 1 ? 'dash' : 'dot', column: `${c + 1}`, row: 2, start: c });
    }
  });
  return marks;
}

interface Cover { readonly chunk: number; readonly from: number; readonly to: number; readonly off: boolean }

/** One cover per chunk after the first: the letter cells it hides, and whether it has slid off (that chunk is uncovered). */
function coversFor(cells: readonly LetterCell[], chunks: readonly number[] | undefined, shown = 1): Cover[] {
  if (!chunks || chunks.length < 2) return [];
  const starts: number[] = [];
  let g = 0;
  for (const len of chunks) { starts.push(Math.max(0, cells.findIndex((c) => c.grapheme === g))); g += len; }
  return starts.slice(1).map((from, i) => ({ chunk: i + 1, from, to: starts[i + 2] ?? cells.length, off: i + 1 < shown }));
}

const displayOf = (id: string): string => GRAPHEMES.get(id)?.display ?? id;

/** The layout, or null when the graphemes do not spell the word (then it is shown as plain text, never wrongly marked). */
function layoutOf(word: string, graphemes: readonly string[] | undefined): { cells: LetterCell[]; ids: readonly string[] } | null {
  const ids = graphemes ?? wordGraphemes(word);
  if (!ids || ids.some((id) => !GRAPHEMES.has(id))) return null;
  const cells = letterLayout(ids, GRAPHEMES);
  return cells.map((c) => c.text).join('') === word ? { cells, ids } : null;
}

/**
 * A written word with UK "sound buttons" under it: a dot per single-letter sound, a dash per multi-letter sound
 * (sh, ee, igh, ck), an arc across a split digraph (a_e). Interactive: tap a mark to hear that sound, tap the word to
 * hear all of it. Static: marks only, so the word's own button keeps working.
 */
export function WordWithSoundButtons({ word, graphemes, audio, focus, chunks, shown, className = '' }: Props) {
  const [lit, setLit] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const layout = layoutOf(word, graphemes);
  if (!layout) return <>{word}</>;
  const { cells, ids } = layout;
  const marks = marksFor(cells);
  const covers = coversFor(cells, chunks, shown);
  const hear = (index: number) => {
    const g = GRAPHEMES.get(ids[index] as string);
    if (!g || !audio) return;
    stopChunkRun(); // a tap during a chunk run's pause ends the run, so it never plays over the child's sound
    void audio.play(graphemeAudioKey(g));
    setLit(index);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLit(null), LIT_MS);
  };
  const hasFocus = cells.some((c) => focus?.includes(ids[c.grapheme] as string));
  const classes = `sbtn ${audio ? 'sbtn--live' : 'sbtn--static'} ${cells.length > LONG_WORD ? 'sbtn--long' : ''} ${hasFocus ? 'sbtn--focused' : ''} ${chunks ? 'sbtn--chunked' : ''} ${className}`;
  const style = { gridTemplateColumns: `repeat(${cells.length}, auto)` } satisfies CSSProperties;
  return (
    <span className={classes} style={style} role={audio ? 'group' : undefined} aria-label={audio ? `Sound buttons for ${word}` : undefined}>
      {!audio && <span className="visually-hidden">{word}</span>}
      {cells.map((c, i) => {
        const isFocus = focus?.includes(ids[c.grapheme] as string) ?? false;
        return <span key={i} className={`sbtn__letter ${isFocus ? 'sbtn__letter--focus' : ''}`} data-focus={isFocus ? 'true' : undefined} aria-hidden="true" style={{ gridColumn: i + 1, gridRow: 1 }}>{c.text}</span>;
      })}
      {audio && (
        <button type="button" className="sbtn__word" aria-label={`Hear the word ${word}`} onClick={() => { stopChunkRun(); void audio.play(wordAudioKey(word)); }} />
      )}
      {marks.map((m) => {
        const cls = `sbtn__mark sbtn__mark--${m.kind} ${audio ? 'sbtn__mark--hit' : ''} ${lit === m.index ? 'is-lit' : ''}`;
        const place = { gridColumn: m.column, gridRow: m.row } satisfies CSSProperties;
        const name = `${graphemeName(displayOf(ids[m.index] as string))} sound`;
        const hidden = covers.some((v) => !v.off && m.start >= v.from && m.start < v.to);
        return audio
          ? <button key={m.index} type="button" className={cls} style={place} aria-label={name} disabled={hidden} onClick={() => hear(m.index)} />
          : <span key={m.index} className={cls} style={place} aria-hidden="true" />;
      })}
      {covers.map((v) => (
        <span key={v.chunk} className={`sbtn__cover ${v.off ? 'sbtn__cover--off' : ''}`} aria-hidden="true" data-chunk={v.chunk}
          style={{ gridColumn: `${v.from + 1} / ${v.to + 1}`, gridRow: '1 / span 3' }}><span className="sbtn__finger">✋</span></span>
      ))}
    </span>
  );
}
