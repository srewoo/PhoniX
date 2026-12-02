import { useMemo } from 'react';
import type { Level } from '@phonix/core';
import { wordChunks } from '@phonix/content';
import type { AudioPort } from '../audio/types';
import { useChunkRead } from '../screens/useChunkRead';
import { WordWithSoundButtons } from './SoundButtons';
import { SpeakButton } from './SpeakButton';

interface Props {
  readonly word: string;
  readonly audio: AudioPort;
  readonly level: Level;
  readonly focus?: readonly string[];
  readonly className?: string;
}

/**
 * A word with sound buttons plus, for words that can be chunked (4+ graphemes), a "Read it in chunks" control: the rest
 * of the word is covered, then each chunk is uncovered and sounded in turn, then the whole word is said.
 */
export function ChunkedWord({ word, audio, level, focus, className }: Props) {
  const chunks = useMemo(() => wordChunks(word), [word]);
  const { shown, start } = useChunkRead(audio, word, chunks ?? []);
  return (
    <>
      <WordWithSoundButtons word={word} audio={audio} focus={focus} className={className}
        chunks={chunks && shown !== null ? chunks.map((c) => c.length) : undefined} shown={shown ?? undefined} />
      {chunks && (
        <SpeakButton className="btn btn--soft btn--md chunk__btn" audio={audio} level={level} icon="✋" speak="instruction.label-read-chunks"
          aria-label={`Read ${word} in chunks`} onClick={start}>Read it in chunks</SpeakButton>
      )}
    </>
  );
}
