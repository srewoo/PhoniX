import { useEffect } from 'react';
import { BADGES, OWL_ITEMS } from '@phonix/core';
import { findUnit } from '@phonix/content';
import { RichText } from '../components/GraphemeLabel';
import { SpeakButton } from '../components/SpeakButton';
import { Owl } from '../components/Owl';
import { Stars } from '../components/Stars';
import { ChallengeOffer } from './ChallengePanel';
import { useApp, useDeps } from '../state/AppProvider';
import { useTone } from '../components/tone';
import { sessionOver } from '../state/selectors';

export function RewardScreen() {
  const { audio, clock } = useDeps();
  const result = useApp((s) => s.lastResult);
  const profile = useApp((s) => s.profile);
  const progress = useApp((s) => s.progress);
  const go = useApp((s) => s.go);
  const redoCheck = useApp((s) => s.redoCheck);
  const tone = useTone();
  const over = useApp((s) => sessionOver(s, clock.now()));
  // Say what was earned, not only "You did it": a non-reader cannot read the lines below.
  useEffect(() => {
    let live = true;
    const keys = ['praise.8',
      ...(result?.newSticker ? ['instruction.reward-sticker'] : []),
      ...(result && result.newOwlItems.length > 0 ? ['instruction.reward-owl'] : []),
      ...(result && result.newBadges.length > 0 ? ['instruction.reward-badge'] : [])];
    void (async () => {
      for (const key of keys) if (!live || (await audio.play(key)) === 'interrupted') return;
    })();
    return () => { live = false; };
  }, [audio, result]);
  if (!result || !profile || !progress) return null;
  const title = findUnit(result.unitId)?.unit.title ?? '';
  const best = Math.max(result.stars, progress.unitResults[result.unitId]?.bestStars ?? 1) as 1 | 2 | 3;
  return (
    <main className="screen screen--centre">
      <Owl colour={profile.owlColour} mood="happy" wiggle items={progress.equipped} size={180} label={tone('owlHappy')} />
      <h1>You finished <RichText text={title} /></h1>
      {/* The saved best: a redo that scores lower never looks like the stars were lost. */}
      <Stars count={best} />
      {result.stars < best && <p>This try: {result.stars} {result.stars === 1 ? 'star' : 'stars'}. Your best stars stay.</p>}
      {result.newSticker && <p><span className="reward__sticker" aria-hidden="true">🌟</span> {tone('newSticker')}</p>}
      {result.newOwlItems.map((id) => <p key={id}>Your owl can now wear the {OWL_ITEMS.find((i) => i.id === id)?.label}.</p>)}
      {result.newBadges.map((id) => <p key={id}>New badge: {BADGES.find((b) => b.id === id)?.label}.</p>)}
      <ChallengeOffer unitId={result.unitId} word={result.challenge} />
      {/* Just the check of this unit again; a lower score never replaces the best stars. Time limits still apply. */}
      <SpeakButton className="btn btn--soft btn--md" audio={audio} level={profile.level} icon="↺" speak="instruction.label-redo-check"
        onClick={() => (over ? go({ name: 'rest' }) : void redoCheck(result.unitId))}>Do the check again</SpeakButton>
      <div className="sticky-go">
        <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={profile.level} icon="🗺️" speak="instruction.label-map"
          onClick={() => go({ name: 'map' })}>Back to the map</SpeakButton>
      </div>
    </main>
  );
}
