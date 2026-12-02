import type { PractiseEntry } from '@phonix/core';
import { Grapheme } from '../../components/GraphemeLabel';

/** "Sounds to practise": sounds a grown-up asked to try again, most recent first. Empty = nothing is shown. */
export function PractiseList({ entries, name, onClear }: { readonly entries: readonly PractiseEntry[]; readonly name: string; readonly onClear: () => void }) {
  if (entries.length === 0) return null;
  return (
    <div className="parent__practise">
      <p>Sounds to practise: {entries.map((e, i) => <span key={e.graphemeId}>{i > 0 && ', '}<Grapheme id={e.graphemeId} />{e.count > 1 ? ` (${e.count})` : ''}</span>)}</p>
      <button type="button" className="parent__link" onClick={onClear}>Clear list for {name}</button>
    </div>
  );
}
