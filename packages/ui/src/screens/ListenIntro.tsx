import { useEffect } from 'react';
import type { Unit } from '@phonix/core';
import { INSTRUCTIONS } from '@phonix/content';
import { Owl } from '../components/Owl';
import { TEACHER } from '../components/OwlItems';
import { Picture } from '../components/Picture';
import { useOwlColour } from '../components/owlContext';
import { SpeakButton } from '../components/SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import '../games/listening.css';

type Kind = NonNullable<Unit['listen']>['kind'];

/** What the owl points at while explaining: pictures only, never a word or a letter. */
const EXAMPLES: Readonly<Record<Kind, readonly { readonly picture: string; readonly label: string; readonly beats?: number }[]>> = {
  rhyme: [{ picture: '🐱', label: 'cat' }, { picture: '🎩', label: 'hat' }],
  beats: [{ picture: '☀️', label: 'sun', beats: 1 }, { picture: '🐰', label: 'rabbit', beats: 2 }, { picture: '🦋', label: 'butterfly', beats: 3 }],
  blend: [{ picture: '🐱', label: 'cat' }],
  spy: [{ picture: '☀️', label: 'sun' }],
};

export const listenIntroKey = (kind: Kind): string => `instruction.listen-intro-${kind}`;

/**
 * The first step of a Listening Land lesson, instead of a meet card (there is no letter to meet): the owl says what the game is
 * and shows pictures of the examples. Spoken on its own; Intermediate and above also get it written (Basic never needs reading).
 */
export function ListenIntro({ unit }: { readonly unit: Unit }) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const advance = useApp((s) => s.advance);
  const owl = useOwlColour();
  const kind = unit.listen?.kind ?? 'rhyme';
  const key = listenIntroKey(kind);
  useEffect(() => { void audio.play(key); }, [audio, key]);
  return (
    <section className="listen-intro" aria-label="The owl explains the game">
      <Owl colour={owl} mood="happy" size={144} items={TEACHER} label="Your owl is talking" />
      {level !== 'basic' && <p className="listen-intro__text">{INSTRUCTIONS[key]}</p>}
      <div className="listen-intro__examples">
        {EXAMPLES[kind].map((e) => (
          <div key={e.label} className="listen-intro__example">
            <span role="img" aria-label={e.label}><Picture emoji={e.picture} /></span>
            {e.beats !== undefined && (
              <ul className="beats" aria-label={`${e.beats} ${e.beats === 1 ? 'beat' : 'beats'}`}>
                {Array.from({ length: e.beats }, (_, i) => <li key={i} className="beats__dot" />)}
              </ul>
            )}
          </div>
        ))}
      </div>
      <div className="listen-intro__controls">
        <SpeakButton className="btn btn--soft btn--lg" audio={audio} level={level} icon="👂" speak="instruction.label-hear-it" onClick={() => void audio.play(key)}>Hear it again</SpeakButton>
        <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon="▶" speak="instruction.label-ready" onClick={() => void advance()}>I am ready to play</SpeakButton>
      </div>
    </section>
  );
}
