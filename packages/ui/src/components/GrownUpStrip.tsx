import './GrownUpStrip.css';

interface Props {
  readonly onSaid: () => void;
  readonly onTryAgain: () => void;
  readonly disabled?: boolean;
}

/**
 * "I sit with my child" controls: a small, dashed, muted strip labelled "For grown-ups", apart from the child's own
 * buttons so it is not mistaken for an answer. Plain text buttons (no spoken labels, no icon-only): it is for adults.
 */
export function GrownUpStrip({ onSaid, onTryAgain, disabled = false }: Props) {
  return (
    <div className="grownup" role="group" aria-label="For grown-ups: mark what your child said">
      <span className="grownup__label">For grown-ups</span>
      <button type="button" className="grownup__btn" disabled={disabled} onClick={onSaid}>✓ Said it</button>
      <button type="button" className="grownup__btn" disabled={disabled} onClick={onTryAgain}>↺ Try again</button>
    </div>
  );
}
