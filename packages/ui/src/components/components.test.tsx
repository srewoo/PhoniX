import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OWL_ITEMS } from '@phonix/core';
import { Button } from './Button';
import { Owl } from './Owl';
import { TEACHER } from './OwlItems';

describe('Button', () => {
  it('is a real button that fires on Enter', async () => {
    const onClick = vi.fn();
    render(<Button variant="primary" onClick={onClick}>Play this sound</Button>);
    screen.getByRole('button', { name: 'Play this sound' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('Owl', () => {
  it('renders an accessible image with equipped items', () => {
    render(<Owl colour="mint" mood="happy" items={['hat-acorn']} label="Your owl" />);
    const img = screen.getByRole('img', { name: 'Your owl' });
    expect(img.querySelector('[data-item="hat-acorn"]')).not.toBeNull();
  });
  it('is announced with its label when one is given', () => {
    render(<Owl colour="mint" mood="idle" label="Your owl" />);
    const img = screen.getByRole('img', { name: 'Your owl' });
    expect(img.getAttribute('role')).toBe('img');
    expect(img.getAttribute('aria-label')).toBe('Your owl');
    expect(img.hasAttribute('aria-hidden')).toBe(false);
  });
  it('is hidden from assistive tech with no role when the label is empty', () => {
    const { container } = render(<Owl colour="mint" mood="idle" label="" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.hasAttribute('role')).toBe(false);
    expect(svg.hasAttribute('aria-label')).toBe(false);
    expect(screen.queryByRole('img')).toBeNull();
  });
  it('draws every item a child can earn, so none is put on and stays invisible', () => {
    for (const { id } of OWL_ITEMS) {
      const { container, unmount } = render(<Owl colour="peach" mood="idle" items={[id]} label="" />);
      expect(container.querySelector(`[data-item="${id}"]`), id).not.toBeNull();
      unmount();
    }
  });
  it('gives each owl its own shading, so hiding one never blanks another', () => {
    const { container } = render(<><Owl colour="peach" mood="idle" label="" /><Owl colour="mint" mood="idle" label="" /></>);
    const ids = Array.from(container.querySelectorAll('radialGradient'), (g) => g.id);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(container.querySelector(`path[fill="url(#${id})"]`)).not.toBeNull();
  });
  it('holds the pointer only when teaching', () => {
    const { container, rerender } = render(<Owl colour="mint" mood="idle" items={TEACHER} label="" />);
    expect(container.querySelectorAll('[data-item="pointer"], [data-item="glasses-round"]')).toHaveLength(2);
    rerender(<Owl colour="mint" mood="idle" label="" />);
    expect(container.querySelector('[data-item]')).toBeNull();
  });
  it('looks sleepy only while thinking', () => {
    const { container, rerender } = render(<Owl colour="mint" mood="thinking" label="" />);
    expect(container.querySelectorAll('[data-lid]')).toHaveLength(2);
    rerender(<Owl colour="mint" mood="idle" label="" />);
    expect(container.querySelector('[data-lid]')).toBeNull();
  });
});
