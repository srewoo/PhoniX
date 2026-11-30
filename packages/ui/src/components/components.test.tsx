import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './Button';
import { Owl } from './Owl';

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
});
