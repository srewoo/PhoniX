import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Grapheme, graphemeLabel, RichText } from './GraphemeLabel';

describe('Grapheme (polish C1: a split digraph shown alone)', () => {
  it('draws a_e as a, a dotted gap box, e, joined by an arc, and names it "a, consonant, e"', () => {
    const { container } = render(<button><Grapheme id="a_e" /></button>);
    expect(screen.getByRole('button', { name: 'a, consonant, e' })).toBeInTheDocument();
    const drawn = container.querySelector('.split');
    expect(drawn).not.toBeNull();
    expect(drawn?.getAttribute('aria-hidden')).toBe('true');
    expect([...drawn!.querySelectorAll('.split__letter')].map((n) => n.textContent)).toEqual(['a', 'e']);
    expect(drawn!.querySelector('.split__gap')).not.toBeNull();
    expect(drawn!.querySelector('.split__arc')).not.toBeNull();
    expect(drawn!.textContent).not.toMatch(/_|a e/);
  });
  it('treats the u_e-oo id the same way (its display is u_e)', () => {
    const { container } = render(<Grapheme id="u_e-oo" />);
    expect([...container.querySelectorAll('.split__letter')].map((n) => n.textContent)).toEqual(['u', 'e']);
    expect(screen.getByText('u, consonant, e')).toHaveClass('visually-hidden');
  });
  it('shows every other grapheme as its plain display', () => {
    const { container } = render(<Grapheme id="th-v" />);
    expect(container.textContent).toBe('th');
    expect(container.querySelector('.split')).toBeNull();
  });
  it('gives a plain accessible label for attributes', () => {
    expect(graphemeLabel('i_e')).toBe('i, consonant, e');
    expect(graphemeLabel('ow-o')).toBe('ow');
  });
});

describe('RichText (polish C2: titles with raw split digraph ids)', () => {
  it('draws every split digraph inside a title and never shows the underscore', () => {
    const { container } = render(<h1><RichText text="Sort by the magic e: a_e, i_e or u_e-oo" /></h1>);
    expect(container.querySelectorAll('.split')).toHaveLength(3);
    const seen = container.cloneNode(true) as HTMLElement;
    seen.querySelectorAll('.visually-hidden').forEach((n) => n.remove());
    expect(seen.textContent).not.toContain('_');
    expect(seen.textContent).toContain('Sort by the magic e: ');
    const name = (screen.getByRole('heading').textContent ?? '');
    expect(name.replace(/\s+/g, ' ')).toContain('a, consonant, e');
    expect(screen.getByRole('heading')).toHaveAccessibleName(/^Sort by the magic e: a, consonant, e ?, i, consonant, e or u, consonant, e$/);
  });
  it('leaves text without split digraphs alone', () => {
    const { container } = render(<RichText text="s a t p" />);
    expect(container.textContent).toBe('s a t p');
  });
});
