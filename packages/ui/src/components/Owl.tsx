import type { OWL_COLOURS } from '@phonix/core';
import './Owl.css';

/** speaking: beak open while an instruction plays. encourage: a warm tilt and smile after a wrong answer (never a frown). */
export type OwlMood = 'idle' | 'happy' | 'thinking' | 'speaking' | 'encourage';
type OwlColour = (typeof OWL_COLOURS)[number];

const BODY: Record<OwlColour, string> = { peach: '#F6C9A8', butter: '#F7E3A1', mint: '#BFE3CF', coral: '#EBA08C' };

interface Props {
  readonly colour: OwlColour;
  readonly mood: OwlMood;
  readonly items?: readonly string[];
  readonly size?: number;
  readonly label: string;
  /** Where the owl looks: -1 left, 0 ahead, 1 right (it watches the choice the child selected). */
  readonly gaze?: number;
  /** A little happy wiggle instead of the hop (the reward screen). Only with mood "happy". */
  readonly wiggle?: boolean;
}

function Items({ items }: { readonly items: readonly string[] }) {
  return (
    <g>
      {items.includes('scarf-mint') && <path data-item="scarf-mint" d="M34 78 Q60 90 86 78 L86 86 Q60 98 34 86Z" fill="#8CCBA8" />}
      {items.includes('hat-acorn') && <path data-item="hat-acorn" d="M40 22 Q60 4 80 22 Z" fill="#B07A4F" />}
      {items.includes('glasses-round') && (
        <g data-item="glasses-round" fill="none" stroke="#3D2C2E" strokeWidth="2.5">
          <circle cx="47" cy="46" r="11" /><circle cx="73" cy="46" r="11" /><path d="M58 46h4" />
        </g>
      )}
      {items.includes('bow-peach') && <path data-item="bow-peach" d="M50 70l10 5 10-5-10-5z" fill="#E9A07F" />}
      {items.includes('crown-leaf') && <path data-item="crown-leaf" d="M42 22l6-10 6 8 6-10 6 10 6-8 6 10z" fill="#7DBE8F" />}
    </g>
  );
}

export function Owl({ colour, mood, items = [], size = 120, label, gaze = 0, wiggle = false }: Props) {
  const eyeLid = mood === 'thinking' ? 4 : 0;
  const look = Math.max(-1, Math.min(1, gaze)) * 4;
  return (
    <svg className={`owl owl--${mood}${wiggle && mood === 'happy' ? ' owl--wiggle' : ''}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} width={size} height={size} viewBox="0 0 120 120" data-gaze={gaze}>
      <ellipse cx="60" cy="70" rx="36" ry="40" fill={BODY[colour]} />
      <path d="M30 40 L38 22 L48 34 Z M90 40 L82 22 L72 34 Z" fill={BODY[colour]} />
      <ellipse cx="60" cy="82" rx="20" ry="22" fill="#FFF8EE" />
      <g className="owl__eyes">
        <circle cx="47" cy="46" r="10" fill="#FFF8EE" /><circle cx="73" cy="46" r="10" fill="#FFF8EE" />
        <circle cx={47 + look} cy={46 + eyeLid / 2} r={5 - eyeLid / 2} fill="#3D2C2E" />
        <circle cx={73 + look} cy={46 + eyeLid / 2} r={5 - eyeLid / 2} fill="#3D2C2E" />
      </g>
      <path d="M56 56 L64 56 L60 63 Z" fill="#E07A5F" />
      {(mood === 'happy' || mood === 'encourage') && <path d="M50 66 Q60 72 70 66" stroke="#3D2C2E" strokeWidth="2" fill="none" />}
      {mood === 'encourage' && <path d="M40 34 Q47 30 54 34 M66 34 Q73 30 80 34" stroke="#3D2C2E" strokeWidth="2" fill="none" strokeLinecap="round" />}
      {mood === 'speaking' && <ellipse data-mouth="open" cx="60" cy="67" rx="4" ry="3" fill="#B5543C" />}
      <Items items={items} />
    </svg>
  );
}
