import type { ReactNode } from 'react';
import type { Level } from '@phonix/core';
import { spokenText } from '@phonix/core';
import type { findUnit } from '@phonix/content';
import { RichText } from '../components/GraphemeLabel';
import { SpeakButton } from '../components/SpeakButton';
import { useTone } from '../components/tone';
import { useDeps } from '../state/AppProvider';
import { MapScene } from './MapScene';
import './MapHero.css';

interface Props {
  readonly lesson: ReturnType<typeof findUnit>;
  /** Played once without a pass: the same lesson again, then the next one opens. */
  readonly again: boolean;
  /** A grown-up chose this one. */
  readonly picked: boolean;
  readonly level: Level;
  readonly worldId: number;
  readonly owl: ReactNode;
  readonly nav: ReactNode;
  readonly onPlay: (unitId: string) => void;
}

/** The first thing on the map: the one lesson to play now, in the land it belongs to. */
export function MapHero({ lesson, again, picked, level, worldId, owl, nav, onPlay }: Props) {
  const { audio } = useDeps();
  const tone = useTone();
  const unit = lesson?.unit;
  const units = lesson?.world.units ?? [];
  const place = units.findIndex((u) => u.id === unit?.id) + 1;
  return (
    <header className="hero">
      <MapScene worldId={worldId} />
      {nav}
      <div className="hero__stage">
        <div className="hero__card">
          {lesson && unit ? (
            <>
              <h1>{picked ? 'Picked for you' : again ? 'Once more' : tone('nextLesson')}</h1>
              <p>{lesson.world.title}, lesson {place} of {units.length}</p>
              <SpeakButton className="btn btn--primary btn--lg hero__play" audio={audio} level={level} icon={again ? '↺' : '▶'} speak="instruction.label-next-lesson"
                {...(again ? { 'aria-label': `Play again ${spokenText(unit.title)}, play once more to open the next one` } : {})} onClick={() => onPlay(unit.id)}>
                {again ? 'Play again' : 'Play'} <RichText text={unit.title} />
              </SpeakButton>
              {again && <p className="hero__hint">{tone('playAgainHint')}</p>}
              {picked && <p className="hero__hint">Your grown-up picked this one.</p>}
            </>
          ) : (
            <>
              <h1>You finished every lesson here</h1>
              <p>Pick any star below to play it again, or try the next level.</p>
            </>
          )}
        </div>
        <div className="hero__owl">{owl}</div>
      </div>
    </header>
  );
}
