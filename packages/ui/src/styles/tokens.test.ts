import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(__dirname, 'tokens.css'), 'utf8');
const token = (name: string): string => {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!match?.[1]) throw new Error(`token --${name} missing`);
  return match[1];
};
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r as number) + 0.7152 * (g as number) + 0.0722 * (b as number);
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe('palette contrast (WCAG AA)', () => {
  it.each(['cream', 'peach', 'butter', 'mint'])('cocoa text on %s >= 4.5', (bg) => {
    expect(ratio(token('cocoa'), token(bg))).toBeGreaterThanOrEqual(4.5);
  });
  it('cocoa on coral >= 3 (large text only)', () => {
    expect(ratio(token('cocoa'), token('coral'))).toBeGreaterThanOrEqual(3);
  });
  it('primary button font-size is always large bold text (>= 1.1667rem)', () => {
    const buttonCss = readFileSync(join(__dirname, '../components/Button.css'), 'utf8');
    const rule = /\.btn--primary\s*\{[^}]*font-size:\s*([\d.]+)rem/.exec(buttonCss);
    expect(rule?.[1]).toBeDefined();
    expect(Number(rule?.[1])).toBeGreaterThanOrEqual(1.1667);
  });
  it('focus ring is visible on cream (>= 3)', () => {
    expect(ratio(token('focus'), token('cream'))).toBeGreaterThanOrEqual(3);
  });
});

describe('calm theme palette (WCAG AA)', () => {
  const calm = readFileSync(join(__dirname, 'calm.css'), 'utf8');
  const tint = (name: string): string => {
    const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(calm);
    if (!match?.[1]) throw new Error(`calm token --${name} missing`);
    return match[1];
  };
  it.each(['peach', 'butter', 'mint'])('cocoa text on calm %s >= 4.5', (bg) => {
    expect(ratio(token('cocoa'), tint(bg))).toBeGreaterThanOrEqual(4.5);
  });
  it('never uses pure black and is loaded by the base stylesheet', () => {
    expect(calm).not.toMatch(/#000(000)?\b|\bblack\b/i);
    expect(readFileSync(join(__dirname, 'base.css'), 'utf8')).toContain("@import './calm.css'");
  });
});
