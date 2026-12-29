import type { ReactNode } from 'react';

/** Repeats a shape along the hills. The middle ones are what a phone shows; the outer ones fill a wide screen. */
const along = (xs: readonly number[], shape: (x: number, i: number) => ReactNode): ReactNode =>
  xs.map((x, i) => <g key={x} transform={`translate(${x} 0)`}>{shape(x, i)}</g>);
const SPOTS = [80, 230, 430, 540, 680, 960, 1110] as const;

const tree = (i: number) => <><rect x="-5" y="196" width="10" height="44" className="scene__far" /><circle cy="180" r={26 + (i % 2) * 8} className="scene__near" /></>;
const house = (i: number) => <rect x="-26" y={150 - (i % 3) * 28} width="52" height="130" rx="4" className={i % 2 ? 'scene__near' : 'scene__far'} />;
const flower = (i: number) => <><path d="M0 250V212" className="scene__line" /><circle cy="206" r={9 + (i % 2) * 3} className="scene__light" /><circle cy="206" r="3.5" className="scene__far" /></>;

/** One quiet landmark per world, in the palette. Decoration only. */
const LANDMARKS: Readonly<Record<number, ReactNode>> = {
  0: along(SPOTS, (_, i) => <path d={`M0 ${232 - (i % 2) * 14}q14 -26 28 0t28 0`} className="scene__line" />),
  1: along(SPOTS, (_, i) => flower(i)),
  2: <path d="M600 210c-60 26 70 44 -10 70s-90 40 -40 90h150c-60 -40 10 -64 40 -90s-90 -44 -140 -70z" className="scene__light" />,
  3: <path d="M330 262q90 -110 190 -10q80 -84 190 14z M850 262q90 -90 210 4z" className="scene__near" />,
  4: along(SPOTS, (_, i) => <path d={`M0 ${176 - (i % 2) * 16}l5 13 14 1-11 9 4 14-12-8-12 8 4-14-11-9 14-1z`} className="scene__light" />),
  5: along(SPOTS, (_, i) => tree(i)),
  6: along(SPOTS, (_, i) => house(i)),
  7: <path d="M470 270V150h22v18h20v-18h22v18h20v-18h22v40h60v-62h20v14h18v-14h20v14h18v-14h20v156z" className="scene__near" />,
  8: along([80, 150, 230, 430, 490, 550, 680, 740, 960, 1040, 1110], (_, i) => house(i)),
  9: <path d="M300 280L440 110l70 84 90-128 150 214z M850 280l110-140 120 140z" className="scene__near" />,
};

/** The land behind the next lesson: sky, a soft low sun, two hills and the world's landmark. Still, and hidden from screen readers. */
export function MapScene({ worldId }: { readonly worldId: number }) {
  const sun = `scene-sun-${worldId}`;
  return (
    <svg className={`scene scene--${worldId % 3}`} viewBox="0 0 1200 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={sun}><stop offset="0" stopColor="var(--cream)" /><stop offset="0.35" stopColor="var(--cream)" stopOpacity="0.75" /><stop offset="1" stopColor="var(--cream)" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1200" height="360" className="scene__sky" />
      <circle cx="760" cy="96" r="210" fill={`url(#${sun})`} />
      <path d="M0 250Q220 170 470 232T900 214T1200 240V360H0z" className="scene__far-hill" />
      {LANDMARKS[worldId] ?? LANDMARKS[1]}
      <path d="M0 304Q300 232 620 286T1200 272V360H0z" className="scene__hill" />
    </svg>
  );
}
