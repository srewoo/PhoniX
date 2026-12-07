import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { LANGUAGES, type LanguageRegistry } from '@phonix/core';
import { renderApp } from '../../test/harness';
import { SettingsTab } from './SettingsTab';

const TWO: LanguageRegistry = [...LANGUAGES, { id: 'es' as 'en', name: 'Español', accents: [{ id: 'mx', label: 'Español (México)', tag: 'es-MX' }] }];

describe('Settings: teaching language', () => {
  it('is hidden while only one language exists', async () => {
    await renderApp(<SettingsTab />);
    expect(screen.queryByText('Teaching language')).toBeNull();
  });
  it('is shown, with the current language selected, when the registry has several', async () => {
    await renderApp(<SettingsTab languages={TWO} />);
    expect(screen.getByText('Teaching language')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Español' })).not.toBeChecked();
  });
});
