import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string): string => readFileSync(resolve(process.cwd(), 'packages/ui/src', file), 'utf8');
const motion = read('styles/motion.css');
const owl = read('components/Owl.css');

/** Everything inside the first `@media (prefers-reduced-motion: no-preference) { ... }` block. */
function allowedBlock(css: string): string {
  const start = css.indexOf('@media (prefers-reduced-motion: no-preference)');
  if (start < 0) return '';
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1);
  }
  return '';
}

describe('motion.css', () => {
  it('is loaded by the base stylesheet', () => {
    expect(read('styles/base.css')).toContain("@import './motion.css'");
  });

  it('has every animation class the UI uses, all inside the no-preference media query (so reduced motion gets none)', () => {
    const allowed = allowedBlock(motion);
    for (const sel of ['.pic--pop', '.options__item--answer', '.options__item--wrong', '.star--pop', '.node--next > .btn']) expect(allowed).toContain(sel);
    // Nothing animates outside the allowed block.
    expect(motion.replace(allowed, '')).not.toMatch(/animation\s*:/);
  });

  it('keeps each effect short and on transform or opacity only', () => {
    const durations = [...allowedBlock(motion).matchAll(/animation:\s*[\w-]+\s+(\d+)ms/g)].map((m) => Number(m[1]));
    expect(durations.length).toBeGreaterThanOrEqual(5);
    // The map pulse (next and play-again buttons) is the one slow, subtle, finite effect (3 cycles); every other effect is 350 ms or less.
    expect(durations.filter((d) => d > 350)).toEqual([2400, 2400]);
    const props = [...allowedBlock(motion).matchAll(/@keyframes[^{]+\{([\s\S]*?\})\s*\}/g)].flatMap((m) => [...(m[1] ?? '').matchAll(/([a-z-]+)\s*:/g)].map((p) => p[1]));
    expect(new Set(props)).toEqual(new Set(['opacity', 'transform']));
  });

  it('the map pulse is finite (a few cycles) and does not fight the press feedback', () => {
    expect(motion).toMatch(/\.node--next > \.btn \{ animation: node-pulse 2400ms ease-in-out 3; \}/);
    expect(motion).toMatch(/\.node--next > \.btn:active \{ animation: none; \}/);
    expect(motion).toMatch(/\.node--practise > \.btn \{ animation: node-pulse 2400ms ease-in-out 3; \}/);
  });

  it('the global reduced-motion rule still shortens anything else', () => {
    expect(read('styles/base.css')).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation-duration:\s*0\.01ms !important/);
  });
});

describe('Owl.css', () => {
  it('blinks only while idle and only where motion is allowed; the wiggle and hop stop under reduced motion', () => {
    const allowed = allowedBlock(owl);
    expect(allowed).toMatch(/\.owl--idle \.owl__eyes[^}]*owl-blink[^}]*infinite/);
    expect(allowed).toMatch(/\.owl--happy\.owl--wiggle[^}]*350ms/);
    expect(owl).toMatch(/prefers-reduced-motion: reduce\) \{ \.owl--happy, \.owl--speaking \{ animation: none; \} \}/);
  });
});
