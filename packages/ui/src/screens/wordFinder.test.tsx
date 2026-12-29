import { afterEach, describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { renderApp } from '../test/harness';
import { wordFromHash } from '../state/wordLink';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('wordFromHash', () => {
  it.each([['#word=Ship', 'ship'], ['#word=don%27t', "don't"], ['#word=two%20words', null], ['#word=%3Cimg%3E', null], ['#other=1', null], ['', null]])('%s gives %s', (hash, word) => {
    expect(wordFromHash(hash)).toBe(word);
  });
});

describe('Sound out a word', () => {
  it('opens from a link, shows the sounds and says the word', async () => {
    window.history.replaceState(null, '', '/#word=ship');
    const { user, audio } = await renderApp();
    expect(await screen.findByRole('region', { name: 'The word ship' })).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    await user.click(screen.getByRole('button', { name: 'Hear the word' }));
    expect(audio.played).toContain('word.ship');
  });
  it('a link while the app is open replaces the word; an unknown word says so and leaves a way on', async () => {
    const { user, store } = await renderApp();
    await act(async () => { window.location.hash = '#word=xylophone'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(await screen.findByText(/does not teach “xylophone” yet/i)).toBeInTheDocument();
    const box = screen.getByLabelText('Type a word');
    await user.clear(box);
    await user.type(box, 'the{Enter}');
    expect(await screen.findByText(/a heart word/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(store.getState().screen.name).toBe('onboarding');
  });
});
