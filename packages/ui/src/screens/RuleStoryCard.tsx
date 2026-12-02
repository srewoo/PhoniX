import { useState } from 'react';
import { wordAudioKey, type Level } from '@phonix/core';
import { storyKey, type RuleStory, type StoryDemo } from '@phonix/content';
import type { AudioPort } from '../audio/types';
import { SpeakButton } from '../components/SpeakButton';
import './RuleStoryCard.css';

interface Props { readonly story: RuleStory; readonly audio: AudioPort; readonly level: Level }

function DemoWord({ word, audio }: { readonly word: string; readonly audio: AudioPort }) {
  return <button type="button" className="rstory__word" onClick={() => void audio.play(wordAudioKey(word))}>{word}</button>;
}

/** "cap -> cape" with a tap-to-hear button on each word, or one tappable example word. */
function Demo({ demo, audio }: { readonly demo: StoryDemo; readonly audio: AudioPort }) {
  if (!demo.from) return <DemoWord word={demo.to} audio={audio} />;
  return (
    <span className="rstory__pair" role="group" aria-label={`Before and after: ${demo.from}, ${demo.to}`}>
      <DemoWord word={demo.from} audio={audio} />
      <span className="rstory__arrow" aria-hidden="true">→</span>
      <DemoWord word={demo.to} audio={audio} />
    </span>
  );
}

/**
 * A tiny story that makes a spelling rule memorable. Basic: always open, spoken automatically by the meet card, with a
 * "Hear the story again" control. Intermediate and Advanced: closed until asked for, so the sound cards stay near the top.
 */
export function RuleStoryCard({ story, audio, level }: Props) {
  const [open, setOpen] = useState(false);
  const basic = level === 'basic';
  const shown = basic || open;
  return (
    <aside className="rstory" aria-label={story.label}>
      {!basic && (
        <button type="button" className="btn btn--soft btn--md rstory__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Hide the story' : story.label}
        </button>
      )}
      {shown && (
        <div className="rstory__body">
          <p className="rstory__text">{story.text}</p>
          <div className="rstory__demos">{story.demo.map((d) => <Demo key={`${d.from ?? ''}-${d.to}`} demo={d} audio={audio} />)}</div>
          <SpeakButton className="btn btn--soft btn--md rstory__again" audio={audio} level={level} icon="📖" speak="instruction.label-hear-story"
            onClick={() => void audio.play(storyKey(story))}>Hear the story again</SpeakButton>
        </div>
      )}
    </aside>
  );
}
