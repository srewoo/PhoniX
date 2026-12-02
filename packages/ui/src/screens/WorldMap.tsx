import { useMemo, type KeyboardEvent } from 'react';
import { LEVELS, spokenText, type Level } from '@phonix/core';
import { worldsForLevel } from '@phonix/content';
import { Button } from '../components/Button';
import { RichText } from '../components/GraphemeLabel';
import { Owl } from '../components/Owl';
import { SpeakButton } from '../components/SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import { gardenOf, goalMet, sessionOver } from '../state/selectors';
import { nodeStates } from './mapLogic';
import './WorldMap.css';

const LEVEL_LABEL: Record<Level, string> = { basic: 'Basic', intermediate: 'Intermediate', advanced: 'Advanced' };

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
  const done = useApp((s) => goalMet(s, today));
  const plants = useApp((s) => gardenOf(s, today).plants);
  const over = useApp((s) => sessionOver(s, clock.now()));
  const level = profile?.level ?? 'basic';
  const worlds = useMemo(() => worldsForLevel(level), [level]);
  const states = useMemo(() => nodeStates(worlds, progress?.unitResults ?? {}), [worlds, progress]);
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
          <Button variant="soft" size="md" onClick={() => go({ name: 'stickers' })}>Stickers</Button>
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
          <p>Today's adventure is done. Your owl is proud of you.</p>
          {(progress.memoryPlayedOn !== today || (memory?.day === today && !memory.finished)) && <Button variant="soft" onClick={() => go({ name: 'memory' })}>Play Owl's Memory Garden</Button>}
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
                  {state === 'next' ? (
                    <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon="▶" speak="instruction.label-next-lesson"
                      onClick={() => play(unit.id)}>Play <RichText text={unit.title} /></SpeakButton>
                  ) : (
                    <button className="node__dot" disabled={state === 'locked'} onClick={() => play(unit.id)}
                      aria-label={state === 'locked' ? `${spokenText(unit.title)}, finish the one before first` : `${spokenText(unit.title)}, ${stars} ${stars === 1 ? 'star' : 'stars'}, play again`}>
                      <span aria-hidden="true">{state === 'done' ? '★'.repeat(Math.max(stars, 1)) : ''}</span>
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
