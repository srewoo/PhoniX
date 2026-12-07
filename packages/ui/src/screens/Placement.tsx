import { useEffect, useMemo, useState } from 'react';
import { Button } from '../components/Button';
import { Grapheme, graphemeLabel } from '../components/GraphemeLabel';
import { OptionGrid } from '../components/OptionGrid';
import { Picture } from '../components/Picture';
import { useApp, useDeps } from '../state/AppProvider';
import { nextRoundIndex, placementRounds, suggestLevel, type PlacementRound } from './placementLogic';
import './collection.css';
import './Placement.css';

type ReadRound = Extract<PlacementRound, { kind: 'decode' }>;

/** No instruction clip fits "read the word, tap its picture", so this grown-up-assisted item is text only (the word is never spoken). */
function ReadItem({ item, onPick }: { readonly item: ReadRound; readonly onPick: (id: string) => void }) {
  const { round } = item;
  return (
    <>
      <h1>Word check</h1>
      <p>Read the word. Tap the picture that matches it.</p>
      <p className="placement__word" aria-label={`The word is ${item.word}`}>{item.word}</p>
      <OptionGrid
        options={round.options.map((id) => ({ id, label: <Picture emoji={round.pictures?.[id] ?? ''} />, ariaLabel: id }))}
        onPick={onPick}
      />
    </>
  );
}

export function Placement() {
  const { audio, clock } = useDeps();
  const go = useApp((s) => s.go);
  const setSuggestedLevel = useApp((s) => s.setSuggestedLevel);
  const rounds = useMemo(() => placementRounds(clock.now()), [clock]);
  const [results, setResults] = useState<boolean[]>([]);
  const index = nextRoundIndex(results);
  const item = index === null ? undefined : rounds[index];
  useEffect(() => { if (item?.kind === 'sound') void audio.play(item.round.prompt); }, [audio, item]);

  if (index === null) {
    const level = suggestLevel(results);
    return (
      <main className="screen screen--centre">
        <h1>Thank you for listening</h1>
        <p>A good place to start is the {level} level. You can change it any time.</p>
        <Button variant="primary" onClick={() => { setSuggestedLevel(level); go({ name: 'onboarding' }); }}>Use {level}</Button>
      </main>
    );
  }
  if (!item) return null;
  const answer = (id: string) => setResults([...results, id === item.round.answer]);
  if (item.kind === 'decode') return <main className="screen screen--centre"><ReadItem item={item} onPick={answer} /></main>;
  return (
    <main className="screen screen--centre">
      <h1>Sound check</h1>
      <button className="big-listen" onClick={() => void audio.play(item.round.prompt)}>Hear the sound</button>
      <OptionGrid
        options={item.round.options.map((id) => ({ id, label: <Grapheme id={id} />, ariaLabel: graphemeLabel(id) }))}
        onPick={answer}
      />
    </main>
  );
}
