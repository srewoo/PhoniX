import { useEffect, useMemo, useState } from 'react';
import { Button } from '../components/Button';
import { Grapheme, graphemeLabel } from '../components/GraphemeLabel';
import { OptionGrid } from '../components/OptionGrid';
import { useApp, useDeps } from '../state/AppProvider';
import { placementRounds, suggestLevel } from './placementLogic';
import './collection.css';

export function Placement() {
  const { audio, clock } = useDeps();
  const go = useApp((s) => s.go);
  const setSuggestedLevel = useApp((s) => s.setSuggestedLevel);
  const rounds = useMemo(() => placementRounds(clock.now()), [clock]);
  const [results, setResults] = useState<boolean[]>([]);
  const misses = results.filter((r) => !r).length;
  const finished = misses >= 2 || results.length === rounds.length;
  const round = rounds[results.length];
  useEffect(() => { if (!finished && round) void audio.play(round.prompt); }, [audio, finished, round]);

  if (finished) {
    const level = suggestLevel(results);
    return (
      <main className="screen screen--centre">
        <h1>Thank you for listening</h1>
        <p>A good place to start is the {level} level. You can change it any time.</p>
        <Button variant="primary" onClick={() => { setSuggestedLevel(level); go({ name: 'onboarding' }); }}>Use {level}</Button>
      </main>
    );
  }
  if (!round) return null;
  return (
    <main className="screen screen--centre">
      <h1>Sound check</h1>
      <button className="big-listen" onClick={() => void audio.play(round.prompt)}>Hear the sound</button>
      <OptionGrid
        options={round.options.map((id) => ({ id, label: <Grapheme id={id} />, ariaLabel: graphemeLabel(id) }))}
        onPick={(id) => setResults([...results, id === round.answer])}
      />
    </main>
  );
}
