import { useCallback, useEffect, useRef } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import { WordWithSoundButtons } from '../../components/SoundButtons';
import { SpeakButton } from '../../components/SpeakButton';
import { markClass } from '../marks';
import { sayAnswer, soundKeys, soundOut } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildFishRounds, isFishCorrect, type FishRound } from './logic';
import '../games.css';

export { buildFishRounds, isFishCorrect };

type Flow = ReturnType<typeof useRoundFlow<FishRound>>;
interface RoundProps { readonly round: FishRound; readonly flow: Flow; readonly props: GameProps<FishRound> }

const roundSoundKeys = (round: FishRound): string[] => soundKeys(round.word.graphemes);

function FishRoundView({ round, flow, props }: RoundProps) {
  const generation = useRef(0);
  const playing = useRef(false);
  // Unmount (round change, key change) cancels any sound-out in flight.
  useEffect(() => () => { generation.current += 1; playing.current = false; }, []);

  /** Sound it out: plays each grapheme, never the whole word (that would give the answer away). */
  const soundOutWord = async () => {
    if (playing.current) return;
    playing.current = true;
    const mine = ++generation.current;
    for (const key of roundSoundKeys(round)) {
      await props.audio.play(key);
      if (generation.current !== mine) return;
    }
    playing.current = false;
  };
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  const mark = (keep: boolean) => {
    if (flow.wrongPicks.has(keep ? 'keep' : 'swim')) return markClass('wrong');
    return locked && keep === round.real ? markClass('answer') : '';
  };
  const choose = (keep: boolean) => flow.submit(isFishCorrect(round, keep), keep ? 'keep' : 'swim');
  return (
    <>
      <button className="word-card fish" aria-label={`${round.word.text}, tap to sound it out`} onClick={() => void soundOutWord()}>
        <span className="fish__icon" aria-hidden="true">🐟</span>{' '}
        {props.level === 'advanced' ? round.word.text : <WordWithSoundButtons word={round.word.text} graphemes={round.word.graphemes} focus={props.focus} />}
      </button>
      <div className="row">
        <SpeakButton className={`tile ${mark(true)}`} audio={props.audio} level={props.level} icon="🎣" speak="instruction.label-keep"
          disabled={locked || flow.wrongPicks.has('keep')} onClick={() => choose(true)}>Keep it, a real word</SpeakButton>
        <SpeakButton className={`tile ${mark(false)}`} audio={props.audio} level={props.level} icon="🌊" speak="instruction.label-swim"
          disabled={locked || flow.wrongPicks.has('swim')} onClick={() => choose(false)}>Let it swim, a silly word</SpeakButton>
      </div>
    </>
  );
}

function WordFishing(props: GameProps<FishRound>) {
  const { audio } = props;
  const onWrong = useCallback((r: FishRound) => void soundOut(audio, r.word.graphemes), [audio]);
  // After the answer, a real word is said so the child links the sounds to the word (review: it was never spoken).
  const onRight = useCallback((r: FishRound) => { if (r.real) void audio.play(wordAudioKey(r.word.text)); }, [audio]);
  const onReveal = useCallback((r: FishRound) => sayAnswer(audio, { sounds: r.word.graphemes, word: r.real ? r.word.text : undefined }), [audio]);
  const flow = useRoundFlow(props, { onWrong, onRight, onReveal });
  if (!flow.round) return null;
  // Basic children cannot read the fish yet, so its sounds play by themselves after the instruction.
  const prompt = props.level === 'basic' ? roundSoundKeys(flow.round) : undefined;
  return (
    <GameShell instructionKey="instruction.word-fishing" prompt={prompt} index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={props.level}>
      <FishRoundView key={flow.round.itemId} round={flow.round} flow={flow} props={props} />
    </GameShell>
  );
}

export const wordFishing: GameModule<FishRound> = { id: 'word-fishing', buildRounds: buildFishRounds, Component: WordFishing };
