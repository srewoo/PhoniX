import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDiagnostics, fixedClock, MemoryKv } from '@phonix/core';
import { resetScreen } from '../state/selectors';
import { ErrorBoundary } from './ErrorBoundary';

const profile = { id: 'a', name: 'A', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' } as const;

describe('resetScreen', () => {
  it('picks map, profiles or onboarding', () => {
    expect(resetScreen({ profile, profiles: [profile] })).toEqual({ name: 'map' });
    expect(resetScreen({ profile: null, profiles: [profile] })).toEqual({ name: 'profiles' });
    expect(resetScreen({ profile: null, profiles: [] })).toEqual({ name: 'onboarding' });
  });
});

describe('ErrorBoundary', () => {
  afterEach(cleanup);
  it('shows the fallback and calls onReset', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const diagnostics = createDiagnostics(new MemoryKv(), fixedClock('2026-11-30', 1));
    const onReset = vi.fn();
    const Boom = (): never => { throw new Error('x'); };
    render(<ErrorBoundary diagnostics={diagnostics} onReset={onReset}><Boom /></ErrorBoundary>);
    await userEvent.click(screen.getByRole('button', { name: /back to the map/i }));
    expect(onReset).toHaveBeenCalledOnce();
  });
});
