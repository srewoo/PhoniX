import { Grapheme } from '../../components/GraphemeLabel';
import type { ProgressSummary } from './progressSummary';

function Sounds({ label, ids, none }: { readonly label: string; readonly ids: readonly string[]; readonly none: string }) {
  return <p>{label}: {ids.length ? ids.map((id, i) => <span key={id}>{i > 0 && ', '}<Grapheme id={id} /></span>) : none}</p>;
}

/** Sounds secure, sounds and words to revisit, and the read-aloud summary (only when the check was used). */
export function SummaryLists({ summary }: { readonly summary: ProgressSummary }) {
  const { spoken } = summary;
  return (
    <>
      <Sounds label="Sounds secure" ids={summary.soundsSecure} none="none yet" />
      <Sounds label="Sounds to revisit" ids={summary.soundsToRevisit} none="none right now" />
      {summary.wordsToRevisit.length > 0 && <p>Words to revisit: {summary.wordsToRevisit.join(', ')}</p>}
      {spoken && (
        <p>Read aloud: {spoken.tried} {spoken.tried === 1 ? 'word' : 'words'} tried, {spoken.heard} heard
          {spoken.tricky.length > 0 && `. Still tricky: ${spoken.tricky.join(', ')}`}</p>
      )}
    </>
  );
}
