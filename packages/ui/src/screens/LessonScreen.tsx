import { useMemo } from 'react';
import { resolveUnit } from '@phonix/core';
import { findUnit } from '@phonix/content';
import { Button } from '../components/Button';
import { GameHost } from '../games/GameHost';
import { useApp } from '../state/AppProvider';
import { MeetCard } from './MeetCard';
import { PickStep } from './PickStep';
import './LessonScreen.css';

const STEPS = ['warmup', 'meet', 'game1', 'game2', 'check'] as const;

export function LessonScreen() {
  const lesson = useApp((s) => s.lesson);
  const accent = useApp((s) => s.household.accent);
  const leaveLesson = useApp((s) => s.leaveLesson);
  const unitId = lesson?.unitId;
  // Memoised so game rounds (built from `unit`) stay stable across re-renders.
  const unit = useMemo(() => {
    const ref = unitId ? findUnit(unitId) : undefined;
    return ref ? resolveUnit(ref.unit, accent) : null;
  }, [unitId, accent]);
  if (!lesson || !unit) return null;
  const stepIndex = STEPS.indexOf(lesson.step as (typeof STEPS)[number]);
  return (
    <main className="screen lesson">
      <header className="lesson__top">
        <Button variant="quiet" size="md" onClick={leaveLesson}>Back to the map</Button>
        <h1 className="lesson__title">{unit.title}</h1>
        <ol className="lesson__steps" aria-label={`Step ${stepIndex + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => <li key={s} className={i < stepIndex ? 'is-done' : i === stepIndex ? 'is-now' : ''} />)}
        </ol>
      </header>
      {lesson.step === 'warmup' && <PickStep rounds={lesson.warmup} instructionKey="instruction.warmup" />}
      {lesson.step === 'meet' && <MeetCard unit={unit} />}
      {lesson.step === 'game1' && <GameHost key="g1" gameId={unit.games[0]} unit={unit} seed={lesson.startedAt + 1} />}
      {lesson.step === 'game2' && <GameHost key="g2" gameId={unit.games[1]} unit={unit} seed={lesson.startedAt + 2} />}
      {lesson.step === 'check' && <PickStep rounds={lesson.check} instructionKey="instruction.check" />}
    </main>
  );
}
