import type { ReactNode } from 'react';
import './OptionGrid.css';

/** label is what shows; ariaLabel names it when the label is not plain text (a picture, a drawn split digraph). */
export interface Option { readonly id: string; readonly label: ReactNode; readonly ariaLabel?: string }
/** wrong: a tried, missed pick (dimmed, dashed, cannot be tapped again); answer: the right one, shown with a tick. */
export type Mark = 'wrong' | 'answer';

interface Props {
  readonly options: readonly Option[];
  readonly onPick: (id: string) => void;
  readonly disabled?: boolean;
  readonly variant?: 'bubble' | 'card';
  readonly marks?: Readonly<Record<string, Mark>>;
}

export function OptionGrid({ options, onPick, disabled = false, variant = 'card', marks = {} }: Props) {
  return (
    <div className={`options options--${variant}`}>
      {options.map((o) => {
        const mark = marks[o.id];
        return (
          <button key={o.id} className={`options__item ${mark ? `options__item--${mark}` : ''}`} disabled={disabled || mark === 'wrong'}
            aria-label={o.ariaLabel ?? (typeof o.label === 'string' ? o.label : undefined)} onClick={() => onPick(o.id)}>
            {o.label}
            {mark === 'answer' && <span className="options__tick" aria-hidden="true">✓</span>}
          </button>
        );
      })}
    </div>
  );
}
