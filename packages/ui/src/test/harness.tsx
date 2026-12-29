import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDiagnostics, fixedClock, MemoryKv, ProgressRepo } from '@phonix/core';
import { App } from '../App';
import { FakeAudio } from '../audio/fakes';
import { createAppStore } from '../state/appStore';
import type { SaveFile } from '../state/deps';
import { AppProvider } from '../state/AppProvider';

export async function renderApp(ui?: ReactElement, opts: { seed?: (repo: ProgressRepo) => Promise<void>; day?: string; persistent?: boolean; welcome?: boolean; saveFile?: SaveFile } = {}) {
  const kv = new MemoryKv();
  const clock = fixedClock(opts.day ?? '2026-11-30', 1_000);
  const diagnostics = createDiagnostics(kv, clock);
  const repo = new ProgressRepo(kv, diagnostics);
  if (opts.seed) await opts.seed(repo);
  const audio = new FakeAudio();
  let n = 0;
  const deps = { repo, diagnostics, audio, clock, persistent: opts.persistent ?? true, newId: () => `p${++n}`, saveFile: opts.saveFile };
  const store = createAppStore(deps);
  // Most tests predate the first-run welcome pages; they start at setup unless a test asks for the welcome.
  if (opts.welcome !== true) store.setState({ welcomeSeen: true });
  const user = userEvent.setup();
  render(<AppProvider deps={deps} store={store}>{ui ?? <App />}</AppProvider>);
  return { store, deps, audio, user };
}
