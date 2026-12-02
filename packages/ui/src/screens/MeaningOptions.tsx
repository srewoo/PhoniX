import type { Level, PickRound } from '@phonix/core';
import type { AudioPort } from '../audio/types';
import type { Mark } from '../components/OptionGrid';
import { markClass } from '../games/marks';
import { sayKeys } from '../games/reveal';

interface Props {
  readonly round: PickRound;
  readonly audio: AudioPort;
  readonly level: Level;
  readonly marks: Readonly<Record<string, Mark>>;
  readonly disabled: boolean;
  readonly onPick: (id: string) => void;
}

/**
 * Morphology meaning round (polish C3): the word built from base + affix is shown and said ("unkind"); each choice is a
 * short written phrase ("not kind") with its own Hear button, so the choices are spoken and written.
 */
export function MeaningOptions({ round, audio, level, marks, disabled, onPick }: Props) {
  const word = round.word ?? '';
  return (
    <div className="meaning">
      <button className="word-card" aria-label={`Hear the word ${word}`} onClick={() => void audio.play(round.prompt)}>{word}</button>
      <ul className="pads" aria-label="What it means">
        {round.options.map((id) => {
          const phrase = round.phrases?.[id];
          if (!phrase) return null;
          return (
            <li key={id} className="pad meaning__pad">
              <button className="pad__hear" aria-label={`Hear ${phrase.text}`} onClick={() => void sayKeys(audio, phrase.keys)}>
                {level === 'basic' ? <span aria-hidden="true">👂</span> : 'Hear'}
              </button>
              <button className={`tile meaning__phrase ${markClass(marks[id])}`} disabled={disabled || marks[id] === 'wrong'} onClick={() => onPick(id)}>
                {phrase.text}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
