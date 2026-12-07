import { useMemo, type KeyboardEvent } from 'react';
import { LEVELS, spokenText, type Level } from '@phonix/core';
import { findUnit, worldsForLevel } from '@phonix/content';
import { Button } from '../components/Button';
import { RichText } from '../components/GraphemeLabel';
import { useTone } from '../components/tone';
import { Owl } from '../components/Owl';
import { SpeakButton } from '../components/SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import { gardenOf, goalMet, sessionOver } from '../state/selectors';
import { lettersGated, nodeStates } from './mapLogic';
import './WorldMap.css';

/** Ids of the Listening Land units, in order. */
const listeningUnitIds = (): string[] => ['w0-u01', 'w0-u02', 'w0-u03', 'w0-u04'].filter((id) => findUnit(id) !== undefined);

const LEVEL_LABEL: Record<Level, string> = { basic: 'Basic', intermediate: 'Intermediate', advanced: 'Advanced' };

function nodeLabel(title: string, state: 'done' | 'open' | 'locked', stars: number, waitingForListening: boolean): string {
  const name = spokenText(title);
  if (state === 'locked') return waitingForListening ? `${name}, play Listening Land first, or skip to letters` : `${name}, opens after the one before`;
  if (state === 'open') return `${name}, play when you like`;
  return `${name}, ${stars} ${stars === 1 ? 'star' : 'stars'}, play again`;
}

export function WorldMap() {
  const { clock, audio } = useDeps();
  const today = clock.today();
  const profile = useApp((s) => s.profile);
  const progress = useApp((s) => s.progress);
  const memory = useApp((s) => s.memory);
  const setLevel = useApp((s) => s.setLevel);
  const go = useApp((s) => s.go);
  const switchProfile = useApp((s) => s.switchProfile);
  const startLesson = useApp((s) => s.startLesson);
  const skipToLetters = useApp((s) => s.skipToLetters);
  const tone = useTone();
  const done = useApp((s) => goalMet(s, today));
  const plants = useApp((s) => gardenOf(s, today).plants);
  const over = useApp((s) => sessionOver(s, clock.now()));
  const level = profile?.level ?? 'basic';
  const worlds = useMemo(() => worldsForLevel(level), [level]);
  const gated = useMemo(() => (profile && progress ? lettersGated(profile, progress, listeningUnitIds()) : false), [profile, progress]);
  const states = useMemo(() => nodeStates(worlds, progress?.unitResults ?? {}, gated), [worlds, progress, gated]);
  if (!profile || !progress) return null;

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = LEVELS.length - 1;
    const target = e.key === 'ArrowRight' ? (i === last ? 0 : i + 1)
      : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1)
      : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
    if (target < 0) return;
    e.preventDefault();
    const next = LEVELS[target];
    if (!next) return;
    void setLevel(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const play = (unitId: string) => (over ? go({ name: 'rest' }) : void startLesson(unitId));

  return (
    <main className="screen map">
      <header className="map__top">
        <Owl colour={profile.owlColour} mood="idle" items={progress.equipped} size={72} label="Your owl" />
        <nav className="map__nav" aria-label="Your things">
          <Button variant="soft" size="md" onClick={() => go({ name: 'garden' })}>Garden ({plants})</Button>
          <Button variant="soft" size="md" onClick={() => go({ name: 'stickers' })}>{tone('stickersNav')}</Button>
          <Button variant="quiet" size="md" onClick={switchProfile}>Switch explorer</Button>
        </nav>
      </header>
      <div role="tablist" aria-label="Level" className="map__levels">
        {LEVELS.map((l, i) => (
          <button key={l} role="tab" id={`tab-${l}`} aria-controls="map-panel" aria-selected={l === level}
            tabIndex={l === level ? 0 : -1} className="map__tab"
            onClick={() => void setLevel(l)} onKeyDown={(e) => onTabKey(e, i)}>{LEVEL_LABEL[l]}</button>
        ))}
      </div>
      {done && (
        <section className="map__done" aria-live="polite">
          <p>{tone('mapDone')}</p>
          {(progress.memoryPlayedOn !== today || (memory?.day === today && !memory.finished)) && <Button variant="soft" onClick={() => go({ name: 'memory' })}>Play Owl's Memory Garden</Button>}
        </section>
      )}
      {gated && level === 'basic' && (
        <section className="map__skip" aria-label="Skip to letters">
          <p>New here? Start with Listening Land. Your ears come first, then the letters.</p>
          <SpeakButton className="btn btn--soft btn--md" audio={audio} level={level} icon="⏭" speak="instruction.label-skip-letters"
            onClick={() => void skipToLetters()}>Skip to letters</SpeakButton>
        </section>
      )}
      <div role="tabpanel" id="map-panel" aria-labelledby={`tab-${level}`} className="map__panel">
      {worlds.map((world) => (
        <section key={world.id} className={`map__world map__world--${world.id}`} aria-labelledby={`world-${world.id}`}>
          <h2 id={`world-${world.id}`}>{world.title}</h2>
          <ol className="map__path">
            {world.units.map((unit) => {
              const state = states.get(unit.id) ?? 'locked';
              const stars = progress.unitResults[unit.id]?.bestStars ?? 0;
              return (
                <li key={unit.id} className={`node node--${state}`}>
                  {state === 'practise' ? (
                    <>
                      <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon="↺" speak="instruction.label-next-lesson"
                        aria-label={`Play again ${spokenText(unit.title)}, play once more to open the next one`} onClick={() => play(unit.id)}>
                        Play again <RichText text={unit.title} />
                      </SpeakButton>
                      <p className="node__hint">{tone('playAgainHint')}</p>
                    </>
                  ) : state === 'next' ? (
                    <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon="▶" speak="instruction.label-next-lesson"
                      onClick={() => play(unit.id)}>Play <RichText text={unit.title} /></SpeakButton>
                  ) : (
                    <button className="node__dot" disabled={state === 'locked'} onClick={() => play(unit.id)}
                      aria-label={nodeLabel(unit.title, state, stars, gated && unit.id.startsWith('w1-'))}>
                      <span aria-hidden="true">{state === 'done' ? '★'.repeat(Math.max(stars, 1)) : state === 'open' ? '▶' : ''}</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      </div>
    </main>
  );
}
