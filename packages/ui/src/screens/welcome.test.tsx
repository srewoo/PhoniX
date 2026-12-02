import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { INSTRUCTIONS } from '@phonix/content';
import { renderApp } from '../test/harness';
import { WELCOME_PAGES } from './Welcome';

describe('first-run welcome', () => {
  it('a fresh install opens with what PhoniX is, how to use it and how it helps, then goes to setup', async () => {
    const { user } = await renderApp(undefined, { welcome: true });
    expect(await screen.findByRole('heading', { name: 'Welcome to PhoniX' })).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /back/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('heading', { name: 'How to use it' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'Welcome to PhoniX' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('heading', { name: 'How it helps your child' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Set up my child' }));
    expect(await screen.findByRole('heading', { name: /meet your owl/i })).toBeInTheDocument();
  });

  it('Skip goes straight to setup, and the sound check does not bring the welcome back', async () => {
    const { user, store } = await renderApp(undefined, { welcome: true });
    await user.click(await screen.findByRole('button', { name: 'Skip' }));
    expect(await screen.findByRole('heading', { name: /meet your owl/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /two minute sound check/i }));
    act(() => store.getState().go({ name: 'onboarding' }));
    expect(await screen.findByRole('heading', { name: /meet your owl/i })).toBeInTheDocument();
  });

  it('"Read it to me" speaks the page, and every page has a spoken version', async () => {
    const { user, audio } = await renderApp(undefined, { welcome: true });
    await user.click(await screen.findByRole('button', { name: /read it to me/i }));
    expect(audio.played.at(-1)).toBe('instruction.welcome-what');
    for (const page of WELCOME_PAGES) expect(INSTRUCTIONS[page.speak], page.speak).toBeTruthy();
  });

  it('adding another child skips the welcome; deleting all data brings it back', async () => {
    const { store } = await renderApp(undefined, {
      welcome: true,
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' }),
    });
    expect(await screen.findByRole('button', { name: /ava/i })).toBeInTheDocument(); // saved explorer loaded
    act(() => store.getState().go({ name: 'onboarding' }));
    expect(await screen.findByRole('heading', { name: /meet your owl/i })).toBeInTheDocument();
    await act(() => store.getState().deleteAllData());
    expect(await screen.findByRole('heading', { name: 'Welcome to PhoniX' })).toBeInTheDocument();
  });
});
