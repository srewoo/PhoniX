import { useEffect, useState } from 'react';
import { graphemeAudioKey, wordAudioKey, type Grapheme, type Unit, type Word } from '@phonix/core';
import { GRAPHEMES, PHONEME_BY_ID } from '@phonix/content';
import type { AudioPort } from '../audio/types';
import { Grapheme as GraphemeView, graphemeLabel, RichText } from '../components/GraphemeLabel';
import { SpeakButton } from '../components/SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import { HeartCard } from './HeartCard';

interface Example { readonly text: string; readonly picture?: string }

/** A word from this unit that really uses the grapheme, pictured if possible (the stock example can spell it differently). */
function exampleFor(g: Grapheme, words: readonly Word[]): Example | undefined {
  const uses = words.filter((w) => w.graphemes.includes(g.id));
  const word = uses.find((w) => w.picture) ?? uses[0];
  if (word) return { text: word.text, picture: word.picture };
  const stock = g.phoneme ? PHONEME_BY_ID.get(g.phoneme)?.example : undefined;
  return stock ? { text: stock } : undefined;
}

/** Basic auto-presents each sound in turn: "letters make sounds", then sound, key word; then the heart words. */
function useBasicPresentation(audio: AudioPort, basic: boolean, unit: Unit, examples: readonly (Example | undefined)[]) {
  const [active, setActive] = useState(-1);
  useEffect(() => {
    let live = true;
    const say = async (key: string) => live && (await audio.play(key)) !== 'interrupted';
    const run = async () => {
      if (!basic) { await audio.play('instruction.meet'); return; }
      if (unit.focus.length > 0 && !(await say('instruction.letters-make-sounds'))) return;
      for (const [i, id] of unit.focus.entries()) {
        const g = GRAPHEMES.get(id);
        if (!g || !live) continue;
        setActive(i);
        if (!(await say(graphemeAudioKey(g)))) return;
        const ex = examples[i];
        if (ex && !(await say(wordAudioKey(ex.text)))) return;
      }
      if (live) setActive(-1);
      if (unit.heartWords.length > 0 && (await say('instruction.heart-word'))) {
        for (const h of unit.heartWords) if (!(await say(wordAudioKey(h)))) return;
      }
    };
    void run();
    return () => { live = false; };
  }, [audio, basic, unit, examples]);
  return active;
}

export function MeetCard({ unit }: { readonly unit: Unit }) {
  const { audio } = useDeps();
  const advance = useApp((s) => s.advance);
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const graphemes = unit.focus.map((id) => GRAPHEMES.get(id)).filter((g) => g !== undefined);
  const [examples] = useState(() => unit.focus.map((id) => { const g = GRAPHEMES.get(id); return g ? exampleFor(g, unit.words) : undefined; }));
  const active = useBasicPresentation(audio, level === 'basic', unit, examples);
  return (
    <section className="meet">
      {unit.rule && <p className="meet__rule"><RichText text={unit.rule} /></p>}
      <div className="meet__cards">
        {graphemes.map((g, i) => {
          const example = examples[unit.focus.indexOf(g.id)];
          return (
            <article key={g.id} className={`meet__card ${i === active ? 'meet__card--now' : ''}`}>
              <button className="meet__grapheme" aria-label={`Hear the sound ${graphemeLabel(g.id)}`} onClick={() => void audio.play(graphemeAudioKey(g))}>
                <GraphemeView id={g.id} />
              </button>
              {example && (
                <button className="meet__example" onClick={() => void audio.play(wordAudioKey(example.text))}>
                  {example.picture && <span className="meet__picture" aria-hidden="true">{example.picture}</span>}
                  {example.text}
                </button>
              )}
            </article>
          );
        })}
        {unit.heartWords.map((h) => <HeartCard key={h} word={h} audio={audio} />)}
      </div>
      <div className="sticky-go">
        <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon="▶" speak="instruction.label-ready"
          onClick={() => void advance()}>I am ready to play</SpeakButton>
      </div>
    </section>
  );
}
