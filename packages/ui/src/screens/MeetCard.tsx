import { useEffect } from 'react';
import { graphemeAudioKey, wordAudioKey, type Unit } from '@phonix/core';
import { GRAPHEMES, PHONEME_BY_ID } from '@phonix/content';
import { Button } from '../components/Button';
import { useApp, useDeps } from '../state/AppProvider';

export function MeetCard({ unit }: { readonly unit: Unit }) {
  const { audio } = useDeps();
  const advance = useApp((s) => s.advance);
  const graphemes = unit.focus.map((id) => GRAPHEMES.get(id)).filter((g) => g !== undefined);
  useEffect(() => { void audio.play('instruction.meet'); }, [audio]);
  return (
    <section className="meet">
      {unit.rule && <p className="meet__rule">{unit.rule}</p>}
      <div className="meet__cards">
        {graphemes.map((g) => {
          const shown = g.display.replace('_', ' ');
          // Prefer a word from this unit that really uses the grapheme: the phoneme's stock example can spell the sound differently (a_e showed "rain").
          const unitWord = unit.words.find((w) => w.graphemes.includes(g.id))?.text;
          const example = unitWord ?? (g.phoneme ? PHONEME_BY_ID.get(g.phoneme)?.example : undefined);
          return (
            <article key={g.id} className="meet__card">
              <button className="meet__grapheme" aria-label={`Hear the sound ${shown}`} onClick={() => void audio.play(graphemeAudioKey(g))}>
                {shown}
              </button>
              {example && <button className="meet__example" onClick={() => void audio.play(wordAudioKey(example))}>{example}</button>}
            </article>
          );
        })}
      </div>
      <Button variant="primary" onClick={() => void advance()}>I am ready to play</Button>
    </section>
  );
}
