import { useState } from 'react';
import type { Level } from '@phonix/core';
import type { AudioPort } from '../audio/types';
import { SpeakButton } from '../components/SpeakButton';

interface Props {
  readonly audio: AudioPort;
  readonly level: Level;
  readonly onRestart: () => void;
}

/** "Start the check again", with a yes/no question first so a stray tap does not throw away the child's answers. */
export function RestartCheck({ audio, level, onRestart }: Props) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <SpeakButton className="btn btn--quiet btn--md pick__restart" audio={audio} level={level} icon="↺" speak="instruction.label-check-again"
        onClick={() => { setAsking(true); void audio.play('instruction.restart-ask'); }}>Start the check again</SpeakButton>
    );
  }
  return (
    <div className="pick__restart pick__restart-ask" role="group" aria-labelledby="restart-ask">
      <p id="restart-ask">Start again from the first question?</p>
      <SpeakButton className="btn btn--soft btn--md" audio={audio} level={level} icon="↺" speak="instruction.label-restart-yes"
        onClick={() => { setAsking(false); onRestart(); }}>Yes, start again</SpeakButton>
      <SpeakButton className="btn btn--primary btn--md" audio={audio} level={level} icon="▶️" speak="instruction.label-restart-no"
        onClick={() => setAsking(false)} autoFocus={level !== 'basic'}>No, keep going</SpeakButton>
    </div>
  );
}
