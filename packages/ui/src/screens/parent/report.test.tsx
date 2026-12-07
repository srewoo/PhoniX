import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderApp } from '../../test/harness';

async function openReport() {
  const ctx = await renderApp(undefined, {
    seed: async (repo) => {
      await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' });
      await repo.saveProgress({ ...(await repo.progress('a')), playDays: ['2026-11-30'], minutesByDay: { '2026-11-30': 12 },
        unitResults: { 'w1-u01': { bestStars: 3, attempts: 2, masteredOn: '2026-11-30', lastScore: { correct: 4, total: 5 } } },
        srs: { 'g:s': { itemId: 'g:s', box: 4, dueOn: '2026-12-01' }, 'g:t': { itemId: 'g:t', box: 1, dueOn: '2026-12-01' } },
        spoken: { ship: { tries: 3, heard: 0, lastAt: 1 } } });
    },
  });
  await screen.findByRole('heading', { name: /who is learning/i });
  ctx.store.getState().go({ name: 'parent' });
  await screen.findByRole('heading', { name: /grown-ups/i });
  return ctx;
}

afterEach(() => vi.restoreAllMocks());

describe('Progress tab detail and Report tab', () => {
  it('shows a unit table with the last check score', async () => {
    await openReport();
    const table = await screen.findByRole('table', { name: /1 of 10 units|units mastered/i });
    expect(table).toHaveTextContent('4 of 5');
    expect(table).toHaveTextContent('2026-11-30');
    expect(screen.getByText(/sounds secure/i)).toHaveTextContent(/sounds secure: s/i);
    expect(screen.getByText(/read aloud/i)).toHaveTextContent(/still tricky: ship/i);
  });
  it('Report tab summarises one explorer and prints', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    const { user } = await openReport();
    await user.click(screen.getByRole('tab', { name: /report/i }));
    const report = await screen.findByRole('article', { name: /report for ava/i });
    expect(report).toHaveTextContent(/level: basic/i);
    expect(report).toHaveTextContent(/last 7 days: 12\. In the last 28 days: 12/i);
    expect(report).toHaveTextContent(/sounds to revisit: t/i);
    await user.click(screen.getByRole('button', { name: /print or save as pdf/i }));
    expect(print).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
  it('the Report tab is reachable by keyboard and Home/End still wrap', async () => {
    const { user } = await openReport();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toContain('Report');
    tabs[0]?.focus();
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /diagnostics/i })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: /report/i })).toHaveFocus();
  });
});
