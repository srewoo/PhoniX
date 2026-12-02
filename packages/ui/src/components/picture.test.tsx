import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { pictureSrc } from '@phonix/content';
import { OptionGrid } from './OptionGrid';
import { Owl } from './Owl';
import { Picture } from './Picture';
import { Stars } from './Stars';

describe('Picture', () => {
  it('shows the bundled file with explicit size, no dragging and async decode', () => {
    const { container } = render(<Picture emoji="🐱" />);
    const img = container.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(pictureSrc('🐱'));
    expect(img.getAttribute('src')).not.toMatch(/^(https?:)?\/\//);
    expect(img).toHaveAttribute('width', '192');
    expect(img).toHaveAttribute('height', '192');
    expect(img).toHaveAttribute('draggable', 'false');
    expect(img).toHaveAttribute('decoding', 'async');
    expect(img).toHaveAttribute('loading', 'eager');
  });

  it('is decorative by default (alt is empty, so it has no accessible name of its own)', () => {
    const { container } = render(<Picture emoji="🐱" />);
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('takes an alt only when asked', () => {
    render(<Picture emoji="🐱" alt="a cat" />);
    expect(screen.getByRole('img', { name: 'a cat' })).toBeInTheDocument();
  });

  it('falls back to the emoji, never a broken image, when the file fails to load', () => {
    const { container } = render(<Picture emoji="🐱" />);
    fireEvent.error(container.querySelector('img') as HTMLImageElement);
    expect(container.querySelector('img')).toBeNull();
    expect(container).toHaveTextContent('🐱');
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('a failed fallback keeps its alt as a name, and a new emoji tries its own file again', () => {
    const { container, rerender } = render(<Picture emoji="🐱" alt="a cat" />);
    fireEvent.error(container.querySelector('img') as HTMLImageElement);
    expect(screen.getByRole('img', { name: 'a cat' })).toHaveTextContent('🐱');
    rerender(<Picture emoji="🐶" alt="a dog" />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe(pictureSrc('🐶'));
  });

  it('leaves the answer button named by the word, not by the picture', () => {
    render(<OptionGrid onPick={() => undefined} options={[{ id: 'cat', label: <Picture emoji="🐱" />, ariaLabel: 'cat' }]} />);
    expect(screen.getByRole('button', { name: 'cat' })).toBeInTheDocument();
  });
});

describe('animation hooks', () => {
  it('pictures pop in by default and can opt out', () => {
    const { container } = render(<><Picture emoji="🐱" /><Picture emoji="🐶" pop={false} /></>);
    const [a, b] = Array.from(container.querySelectorAll('img'));
    expect(a).toHaveClass('pic--pop');
    expect(b).not.toHaveClass('pic--pop');
  });

  it('earned stars pop in one by one (stagger index), unearned ones stay still', () => {
    const { container } = render(<Stars count={2} />);
    const stars = Array.from(container.querySelectorAll('.star')) as HTMLElement[];
    expect(stars.map((s) => s.classList.contains('star--pop'))).toEqual([true, true, false]);
    expect(stars.map((s) => s.style.getPropertyValue('--i'))).toEqual(['0', '1', '2']);
  });

  it('the owl has blinking eyes, and the wiggle only applies to a happy owl', () => {
    const { container, rerender } = render(<Owl colour="mint" mood="idle" label="" wiggle />);
    expect(container.querySelector('.owl__eyes')).not.toBeNull();
    expect(container.querySelector('svg')).not.toHaveClass('owl--wiggle');
    rerender(<Owl colour="mint" mood="happy" label="" wiggle />);
    expect(container.querySelector('svg')).toHaveClass('owl--wiggle');
    rerender(<Owl colour="mint" mood="happy" label="" />);
    expect(container.querySelector('svg')).not.toHaveClass('owl--wiggle');
  });
});
