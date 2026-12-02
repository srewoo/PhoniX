import { useCallback, useRef, useState } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import { Picture } from '../../components/Picture';
import { SpeakButton } from '../../components/SpeakButton';
import type { AudioPort } from '../../audio/types';
import { REVEAL_INTRO, sayKeys } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow, type Feedback } from '../useRoundFlow';
import { buildBeatRounds, MAX_TAPS, TAP_DEBOUNCE_MS, type BeatRound } from './logic';
import '../listening.css';

export { buildBeatRounds, type BeatRound };

interface BodyProps {
  readonly round: BeatRound;
  readonly audio: AudioPort;
  readonly level: GameProps<BeatRound>['level'];
  readonly feedback: Feedback;
  readonly submit: (correct: boolean) => void;
  /** Registers how to clear the taps, so a wrong first try can start the child again. */
  readonly clearRef: { current: (() => void) | null };
}

/** The drum, the dots the child has tapped, and Check. After a miss or a reveal the dots show the word's real beats. */
function BeatsBody({ round, audio, level, feedback, submit, clearRef }: BodyProps) {
  const [taps, setTaps] = useState(0);
  const last = useRef(-Infinity);
  clearRef.current = () => { setTaps(0); last.current = -Infinity; };
  const locked = feedback === 'right' || feedback === 'reveal';
  const tap = () => {
    const now = Date.now();
    if (locked || now - last.current < TAP_DEBOUNCE_MS || taps >= MAX_TAPS) return;
    last.current = now;
    audio.sfx('tap');
    setTaps(taps + 1);
  };
  const shown = feedback === 'reveal' ? round.beats : taps;
  return (
    <>
      <button type="button" className="listen__pic listen__pic--target" aria-label={round.word} onClick={() => void audio.play(wordAudioKey(round.word))}><Picture emoji={round.picture} /></button>
      <button className="big-listen" onClick={() => void audio.play(wordAudioKey(round.word))}>
        {level === 'basic' && <span aria-hidden="true">👂 </span>}Hear it again
      </button>
      <SpeakButton className="drum" audio={audio} level={level} icon="🥁" speak="instruction.label-drum" disabled={locked} onClick={tap}>
        {level !== 'basic' && <span aria-hidden="true">🥁</span>}<span className="visually-hidden">Drum</span>
      </SpeakButton>
      <ul className={`beats ${feedback === 'reveal' ? 'beats--answer' : ''}`} aria-label={`Beats: ${shown}`}>
        {Array.from({ length: shown }, (_, i) => <li key={i} className="beats__dot" />)}
      </ul>
      <div className="beats__actions">
        <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon="✓" speak="instruction.label-check" disabled={locked || taps === 0}
          onClick={() => { const ok = taps === round.beats; submit(ok); if (!ok) clearRef.current?.(); }}>Check</SpeakButton>
        <SpeakButton className="btn btn--quiet btn--md" audio={audio} level={level} icon="↺" speak="instruction.label-start-again" disabled={locked || taps === 0}
          onClick={() => clearRef.current?.()}>Start again</SpeakButton>
      </div>
    </>
  );
}

function ClapBeats(props: GameProps<BeatRound>) {
  const { audio, level, intro } = props;
  const clear = useRef<(() => void) | null>(null);
  const word = (r: BeatRound) => wordAudioKey(r.word);
  // A wrong Check clears the taps at once (BeatsBody), so a quick new try is never wiped by the replay that follows.
  const onWrong = useCallback((r: BeatRound) => void sayKeys(audio, [word(r)]), [audio]);
  const onRight = useCallback((r: BeatRound) => sayKeys(audio, [word(r)]), [audio]);
  const onReveal = useCallback((r: BeatRound) => sayKeys(audio, [REVEAL_INTRO, word(r)]), [audio]);
  const flow = useRoundFlow(props, { onWrong, onRight, onReveal });
  const round = flow.round;
  if (!round) return null;
  return (
    <GameShell instructionKey="instruction.clap-beats" intro={intro} prompt={word(round)} roundKey={round.itemId} index={flow.index} total={flow.total}
      feedback={flow.feedback} audio={audio} level={level}>
      <BeatsBody key={round.itemId} round={round} audio={audio} level={level} feedback={flow.feedback} submit={(ok) => flow.submit(ok)} clearRef={clear} />
    </GameShell>
  );
}

export const clapBeats: GameModule<BeatRound> = { id: 'clap-beats', buildRounds: buildBeatRounds, Component: ClapBeats };
