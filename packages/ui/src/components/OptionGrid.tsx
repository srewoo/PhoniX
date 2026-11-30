import './OptionGrid.css';

export interface Option { readonly id: string; readonly label: string; readonly ariaLabel?: string }

interface Props {
  readonly options: readonly Option[];
  readonly onPick: (id: string) => void;
  readonly disabled?: boolean;
  readonly variant?: 'bubble' | 'card';
}

export function OptionGrid({ options, onPick, disabled = false, variant = 'card' }: Props) {
  return (
    <div className={`options options--${variant}`}>
      {options.map((o) => (
        <button key={o.id} className="options__item" disabled={disabled} aria-label={o.ariaLabel ?? o.label} onClick={() => onPick(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
