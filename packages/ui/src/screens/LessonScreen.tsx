import { useMemo } from 'react';
import { resolveUnit } from '@phonix/core';
import { findUnit } from '@phonix/content';
import { Button } from '../components/Button';
import { RichText } from '../components/GraphemeLabel';
import { OwlColourContext } from '../components/owlContext';
import { GameHost } from '../games/GameHost';
import { useApp } from '../state/AppProvider';
import { checkInstructionKey } from '../state/checkInstruction';
import { HuntStep } from './HuntStep';
import { MeetCard } from './MeetCard';
import { PickStep } from './PickStep';
import { SpeedSounds } from './SpeedSounds';
import './LessonScreen.css';

const STEPS = ['speed', 'warmup', 'meet', 'hunt', 'game1', 'game2', 'meaning', 'check'] as const;

export function LessonScreen() {
  const lesson = useApp((s) => s.lesson);
  const accent = useApp((s) => s.household.accent);
  const leaveLesson = useApp((s) => s.leaveLesson);
  const restartCheck = useApp((s) => s.restartCheck);
  const owl = useApp((s) => s.profile?.owlColour ?? 'peach');
  const unitId = lesson?.unitId;
  // Memoised so game rounds (built from `unit`) stay stable across re-renders.
  const unit = useMemo(() => {
    const ref = unitId ? findUnit(unitId) : undefined;
    return ref ? resolveUnit(ref.unit, accent) : null;
  }, [unitId, accent]);
  if (!lesson || !unit) return null;
  // Only steps the lesson will actually show count as dots: speed, warm-up, hunt and meaning are skipped when empty (older
  // saved lessons have no speed or hunt; a first lesson has no warm-up). A redo of just the check has one step.
  const has = (s: (typeof STEPS)[number]) => {
    if (s === 'speed') return (lesson.speed?.length ?? 0) > 0;
    if (s === 'warmup') return lesson.warmup.length > 0;
    if (s === 'hunt') return (lesson.hunt?.length ?? 0) > 0;
    if (s === 'meaning') return lesson.meaning.length > 0;
    return true;
  };
  const steps = lesson.checkOnly ? ['check' as const] : STEPS.filter(has);
  const stepIndex = steps.indexOf(lesson.step as (typeof STEPS)[number]);
  return (
    <OwlColourContext.Provider value={owl}>
    <main className="screen lesson">
      <header className="lesson__top">
        <Button variant="quiet" size="md" onClick={leaveLesson}>Back to the map</Button>
        <h1 className="lesson__title"><RichText text={unit.title} /></h1>
        <ol className="lesson__steps" aria-label={`Step ${stepIndex + 1} of ${steps.length}`}>
          {steps.map((s, i) => <li key={s} className={i < stepIndex ? 'is-done' : i === stepIndex ? 'is-now' : ''} />)}
        </ol>
      </header>
      {lesson.step === 'speed' && <SpeedSounds key="speed" sounds={lesson.speed ?? []} />}
      {lesson.step === 'warmup' && <PickStep rounds={lesson.warmup} instructionKey={checkInstructionKey} intro="instruction.warmup" />}
      {lesson.step === 'meet' && <MeetCard unit={unit} />}
      {lesson.step === 'hunt' && <HuntStep key="hunt" rounds={lesson.hunt ?? []} />}
      {lesson.step === 'game1' && <GameHost key="g1" gameId={unit.games[0]} unit={unit} seed={lesson.startedAt + 1} />}
      {lesson.step === 'game2' && <GameHost key="g2" gameId={unit.games[1]} unit={unit} seed={lesson.startedAt + 2} />}
      {lesson.step === 'meaning' && <PickStep key="meaning" rounds={lesson.meaning} instructionKey="instruction.meaning" />}
      {/* No focus colour on any answer choice (warm-up, check): it could give the answer away (ship vs sip). */}
      {lesson.step === 'check' && (
        <PickStep key={`check-${lesson.checkRun ?? 0}`} rounds={lesson.check} instructionKey={checkInstructionKey} intro="instruction.check"
          onRestart={() => void restartCheck()} />
      )}
    </main>
    </OwlColourContext.Provider>
  );
}
