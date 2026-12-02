import type { ReactNode } from 'react';
import type { LetterCell } from '@phonix/core';
import './LetterRow.css';

interface Props {
  readonly cells: readonly LetterCell[];
  readonly render: (cell: LetterCell, index: number) => ReactNode;
  readonly className?: string;
  readonly label?: string;
}

/**
 * Lays letters out in their real positions and draws an arc under each split digraph, so "like" shows as
 * l i k e with the i and e joined (review M5), never "l / i e / k".
 */
export function LetterRow({ cells, render, className = '', label }: Props) {
  const arcs = cells.flatMap((cell, head) => {
    if (cell.part !== 'split-head') return [];
    const tail = cells.findIndex((c, i) => i > head && c.part === 'split-tail' && c.grapheme === cell.grapheme);
    return tail > head ? [{ head, tail }] : [];
  });
  return (
    <div className={`letter-row ${className}`} style={{ gridTemplateColumns: `repeat(${cells.length}, auto)` }} aria-label={label} role={label ? 'group' : undefined}>
      {cells.map((cell, i) => <div key={i} className="letter-row__cell" style={{ gridColumn: i + 1, gridRow: 1 }}>{render(cell, i)}</div>)}
      {arcs.map(({ head, tail }) => (
        <span key={`arc-${head}`} className="letter-row__arc" aria-hidden="true" style={{ gridColumn: `${head + 1} / ${tail + 2}`, gridRow: 2 }} />
      ))}
    </div>
  );
}
