import { useId } from 'react';
import type { OWL_COLOURS } from '@phonix/core';
import { OwlItems, OwlItemsBehind } from './OwlItems';
import './Owl.css';

/** speaking: beak open while an instruction plays. encourage: a warm tilt and smile after a wrong answer (never a frown). */
export type OwlMood = 'idle' | 'happy' | 'thinking' | 'speaking' | 'encourage';
type OwlColour = (typeof OWL_COLOURS)[number];

interface Feathers {
  /** Where the soft light falls, top left. */
  readonly light: string;
  readonly body: string;
  /** Wings, ears and the thin line round the owl: deeper, so it never melts into a card of its own colour. */
  readonly deep: string;
  /** The pale mask round the eyes and the chest feathers. */
  readonly face: string;
  readonly iris: string;
}
const FEATHERS: Record<OwlColour, Feathers> = {
  peach: { light: '#FCDDC5', body: '#F2B88F', deep: '#DB9466', face: '#FFEBDC', iris: '#B8713F' },
  butter: { light: '#FCF0C2', body: '#EFD27C', deep: '#D3AF49', face: '#FFF8DF', iris: '#A9822A' },
  mint: { light: '#D9F0E3', body: '#A5D3BA', deep: '#73AE8E', face: '#EEF9F2', iris: '#4E8F70' },
  coral: { light: '#F8C3B4', body: '#E5917B', deep: '#C66E57', face: '#FFE5DD', iris: '#A9513C' },
};
const COCOA = '#3D2C2E';
const BEAK = '#F0B44C';
const BEAK_LIGHT = '#F9D27E';
const EYES = [42, 78] as const;
const MIRROR = 'matrix(-1 0 0 1 120 0)';
/** Head with swept ear tufts, two cheek feathers each side and a rounded chin. */
const HEAD = 'M60 21 C48 21 37 22 29 18 C23 15 19 11 15 7 C12 4 9 6 9 11 C9 20 11 27 15 33 C10 42 8 53 11 71 C11.5 74 13 74 15 72 L20 67 C21 72 23 76 26 80 C27.5 82 29 81 30 79 L32 76 C40 81 50 83 60 83 C70 83 80 81 88 76 L90 79 C91 81 92.5 82 94 80 C97 76 99 72 100 67 L105 72 C107 74 108.5 74 109 71 C112 53 110 42 105 33 C109 27 111 20 111 11 C111 6 108 4 105 7 C101 11 97 15 91 18 C83 22 72 21 60 21Z';
const BODY = 'M60 56 C38 56 27 70 27 88 C27 104 41 112 60 112 C79 112 93 104 93 88 C93 70 82 56 60 56Z';
const EAR = 'M14 13 C19 19 25 22 32 24 C26 26 21 29 18 32 C15 26 13.5 20 14 13Z';
const WING = 'M32 70 C17 75 10 90 15 106 C17 108 20 106 21 103 C22 107 26 108 28 104 C35 95 37 82 32 70Z';
const WING_FEATHERS = 'M21 103 C20 96 21 91 23 87 M28 104 C28 98 28 94 29 90';
/** The teaching wing, held out to hold the pointer. */
const WING_OUT = 'M84 72 C93 73 98 79 104 83 C109 81 114 84 113 89 C111 93 105 93 101 94 C93 97 86 93 83 88Z';
/** A row of rounded chest feathers hanging down to y. */
const featherRow = (y: number, from: number): string => `M20 60 L100 60 L100 ${y} ${`q-${from} 9 -${from * 2} 0 `.repeat(Math.ceil(40 / from))}Z`;

interface Props {
  readonly colour: OwlColour;
  readonly mood: OwlMood;
  /** What it wears (OWL_ITEMS). 'pointer' is not a reward: it is the teaching owl, see TEACHER in OwlItems.tsx. */
  readonly items?: readonly string[];
  readonly size?: number;
  readonly label: string;
  /** Where the owl looks: -1 left, 0 ahead, 1 right (it watches the choice the child selected). */
  readonly gaze?: number;
  /** A little happy wiggle instead of the hop (the reward screen). Only with mood "happy". */
  readonly wiggle?: boolean;
}

function Eyes({ look, sleepy, lid, iris }: { readonly look: number; readonly sleepy: boolean; readonly lid: string; readonly iris: string }) {
  return (
    <g className="owl__eyes">
      {EYES.map((x) => (
        <g key={x}>
          <circle cx={x} cy="48" r="15" fill="#FFFFFF" />
          <circle cx={x + look} cy="49" r="11.5" fill={iris} />
          <circle cx={x + look} cy="49" r="8.5" fill={COCOA} />
          <circle cx={x + look - 3.5} cy="44.5" r="3.6" fill="#FFFFFF" />
          <circle cx={x + look + 3.5} cy="53" r="1.8" fill="#FFFFFF" />
          {sleepy && <path data-lid="" d={`M${x - 14.3} 42 A15.5 15.5 0 0 1 ${x + 14.3} 42 Q${x} 36 ${x - 14.3} 42Z`} fill={lid} />}
        </g>
      ))}
    </g>
  );
}

function Feet() {
  return (
    <g>
      {[38, 45, 52, 68, 75, 82].map((x) => (
        <g key={x}><ellipse cx={x} cy="111" rx="4" ry="6" fill={BEAK} /><ellipse cx={x - 0.8} cy="110" rx="2" ry="3.6" fill={BEAK_LIGHT} /></g>
      ))}
    </g>
  );
}

/** Body, chest feathers and wings: everything under the head. */
function Torso({ paint, clip, feathers, teaching }: { readonly paint: string; readonly clip: string; readonly feathers: Feathers; readonly teaching: boolean }) {
  const { deep, face } = feathers;
  const line = { stroke: deep, strokeOpacity: 0.45, strokeWidth: 1.2 };
  return (
    <g>
      <clipPath id={clip}><path d={BODY} /></clipPath>
      <path d={BODY} fill={paint} stroke={deep} strokeWidth="1.5" />
      <g clipPath={`url(#${clip})`}>
        <path d={featherRow(101, 8)} fill={face} {...line} />
        <path d={featherRow(91, 10)} fill={face} {...line} />
        <path d={HEAD} transform="translate(0 4)" fill={deep} opacity="0.28" />
      </g>
      <Feet />
      <path d={WING} fill={deep} /><path d={WING_FEATHERS} stroke={face} strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      {teaching ? <TeachingWing fill={deep} /> : (
        <g transform={MIRROR}><path d={WING} fill={deep} /><path d={WING_FEATHERS} stroke={face} strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" fill="none" /></g>
      )}
    </g>
  );
}

function TeachingWing({ fill }: { readonly fill: string }) {
  return (
    <g data-item="pointer">
      <path d={WING_OUT} fill={fill} />
      <path d="M104 99 L117 46" stroke="#8A5D3B" strokeWidth="3" strokeLinecap="round" />
      <circle cx="117" cy="45" r="2.6" fill="#FFF8EE" stroke="#8A5D3B" strokeWidth="1.2" />
      <path d="M103 88 Q108 84 112 88" stroke={fill} strokeWidth="5" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Mouth({ mood }: { readonly mood: OwlMood }) {
  return (
    <>
      {mood === 'speaking' && <ellipse data-mouth="open" cx="60" cy="70" rx="4.5" ry="4" fill="#A54D3A" />}
      <path d="M53.5 59 Q60 54 66.5 59 Q65 66 60 70 Q55 66 53.5 59Z" fill={BEAK} />
      <path d="M56 59.5 Q59 57.5 60.5 59 Q60 63 58.5 65 Q56 63 56 59.5Z" fill={BEAK_LIGHT} />
      {(mood === 'idle' || mood === 'thinking') && <path d="M56 74 Q60 77 64 74" stroke={COCOA} strokeWidth="2" fill="none" strokeLinecap="round" />}
      {(mood === 'happy' || mood === 'encourage') && <path d="M52 73 Q60 80 68 73" stroke={COCOA} strokeWidth="2.2" fill="none" strokeLinecap="round" />}
      {mood === 'encourage' && <path data-brows="" d="M35 29 Q42 25 49 29 M71 29 Q78 25 85 29" stroke={COCOA} strokeWidth="2.2" fill="none" strokeLinecap="round" />}
    </>
  );
}

export function Owl({ colour, mood, items = [], size = 120, label, gaze = 0, wiggle = false }: Props) {
  // One gradient per drawing: a shared id would lose its fill when the first owl on the page is hidden.
  const id = useId().replace(/:/g, '');
  const paint = `url(#owl-light-${id})`;
  const { light: glow, body, deep, face, iris } = FEATHERS[colour];
  const look = Math.max(-1, Math.min(1, gaze)) * 3;
  return (
    <svg className={`owl owl--${mood}${wiggle && mood === 'happy' ? ' owl--wiggle' : ''}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} width={size} height={size} viewBox="0 0 120 120" data-gaze={gaze}>
      <defs>
        <radialGradient id={`owl-light-${id}`} cx="0.36" cy="0.22" r="0.85">
          <stop offset="0" stopColor={glow} /><stop offset="1" stopColor={body} />
        </radialGradient>
      </defs>
      <OwlItemsBehind items={items} />
      <Torso paint={paint} clip={`owl-body-${id}`} feathers={FEATHERS[colour]} teaching={items.includes('pointer')} />
      <path d={HEAD} fill={paint} stroke={deep} strokeWidth="1.5" strokeLinejoin="round" />
      <path d={EAR} fill={deep} opacity="0.55" /><path d={EAR} transform={MIRROR} fill={deep} opacity="0.55" />
      <circle cx="41" cy="50" r="21" fill={face} /><circle cx="79" cy="50" r="21" fill={face} />
      <ellipse cx="25" cy="67" rx="6" ry="4" fill="#E88F7A" opacity="0.45" /><ellipse cx="95" cy="67" rx="6" ry="4" fill="#E88F7A" opacity="0.45" />
      <Eyes look={look} sleepy={mood === 'thinking'} lid={body} iris={iris} />
      <Mouth mood={mood} />
      <OwlItems items={items} />
    </svg>
  );
}
