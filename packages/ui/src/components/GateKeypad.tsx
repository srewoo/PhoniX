import { GATE_ANSWER_DIGITS } from './parentGateLogic';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

interface Props {
  readonly entered: string;
  readonly onDigit: (d: string) => void;
  readonly onDelete: () => void;
}

/** On-screen number pad for the grown-up check: digits 0-9 and delete, every key at least 64px. */
export function GateKeypad({ entered, onDigit, onDelete }: Props) {
  const shown = entered.padEnd(GATE_ANSWER_DIGITS, '_').split('').join(' ');
  return (
    <div className="gate__entry">
      <p className="gate__answer" role="status" aria-label="Your answer">{shown}</p>
      <div className="gate__keypad" role="group" aria-label="Number keypad">
        {DIGITS.map((d) => <button key={d} type="button" className="gate__key" onClick={() => onDigit(d)}>{d}</button>)}
        <button type="button" className="gate__key gate__key--delete" aria-label="Delete last digit" onClick={onDelete}>Delete</button>
        <button type="button" className="gate__key" onClick={() => onDigit('0')}>0</button>
      </div>
    </div>
  );
}
