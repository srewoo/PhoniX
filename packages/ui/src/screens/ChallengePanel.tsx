import { useEffect, useRef, useState } from 'react';
import { wordAudioKey } from '@phonix/core';
import { findUnit } from '@phonix/content';
import { ChunkedWord } from '../components/ChunkedWord';
import { MicCheck } from '../components/MicCheck';
import { focusQuietly, SpeakButton } from '../components/SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import './ChallengePanel.css';

const OPEN_ID = 'challenge-open';

interface PanelProps { readonly word: string; readonly focus: readonly string[]; readonly onClose: () => void }

/** The open card: one stretch word with sound buttons (and chunks if it has them); "Hear the word" is the self-check. */
function ChallengeCard({ word, focus, onClose }: PanelProps) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // Focus the heading, not a button: a Basic SpeakButton would say its label and clip the intro below.
    heading.current?.focus({ preventScroll: true });
    let live = true;
    void (async () => {
      await audio.preload([wordAudioKey(word), 'instruction.challenge-intro']);
      if (live && level === 'basic') await audio.play('instruction.challenge-intro');
    })();
    return () => { live = false; };
  }, [audio, level, word]);
  return (
    <section className="challenge" role="group" aria-labelledby="challenge-title"
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <h2 id="challenge-title" ref={heading} tabIndex={-1} className="challenge__title">Challenge word</h2>
      <p className="challenge__hint">Tap the sounds, then read it. No score, just for fun.</p>
      <ChunkedWord word={word} audio={audio} level={level} focus={focus} className="challenge__word" />
      <MicCheck word={word} />
      <div className="challenge__actions">
        <SpeakButton className="btn btn--soft btn--md" audio={audio} level={level} icon="👂" speak="instruction.label-hear-word"
          onClick={() => void audio.play(wordAudioKey(word))}>Hear the word</SpeakButton>
        <SpeakButton className="btn btn--soft btn--md" audio={audio} level={level} icon="✖️" speak="instruction.label-close"
          onClick={onClose}>Close</SpeakButton>
      </div>
    </section>
  );
}

/** On the reward screen after a full lesson (Basic and Intermediate): a button that opens the challenge word. Never scored. */
export function ChallengeOffer({ unitId, word }: { readonly unitId: string; readonly word: string | undefined }) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const [open, setOpen] = useState(false);
  if (!word || level === 'advanced') return null;
  const focus = findUnit(unitId)?.unit.focus ?? [];
  const close = () => { setOpen(false); audio.stopVoice(); queueMicrotask(() => focusQuietly(OPEN_ID)); };
  return open
    ? <ChallengeCard word={word} focus={focus} onClose={close} />
    : (
      <SpeakButton id={OPEN_ID} className="btn btn--soft btn--md" audio={audio} level={level} icon="🎯" speak="instruction.label-challenge"
        onClick={() => setOpen(true)}>Try the challenge word</SpeakButton>
    );
}
