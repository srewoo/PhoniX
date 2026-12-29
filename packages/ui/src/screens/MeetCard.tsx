import { useEffect, useMemo, useState } from 'react';
import { graphemeAudioKey, wordAudioKey, type Grapheme, type Level, type Unit, type Word } from '@phonix/core';
import { GRAPHEMES, PHONEME_BY_ID, storyForUnit, storyKey, tipKey, tipsForFocus, type SoundTip } from '@phonix/content';
import type { AudioPort } from '../audio/types';
import { Grapheme as GraphemeView, graphemeLabel, RichText } from '../components/GraphemeLabel';
import { ChunkedWord } from '../components/ChunkedWord';
import { Picture } from '../components/Picture';
import { GrownUpStrip } from '../components/GrownUpStrip';
import { useMarkWait, type MarkChoice } from '../components/useMarkWait';
import { focusQuietly, SpeakButton } from '../components/SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import { HeartCard } from './HeartCard';
import { RuleStoryCard } from './RuleStoryCard';
import { TracePanel } from '../tracing/TracePanel';
import { traceLetter } from '../tracing/traceLogic';

const TRACE_OPEN_PREFIX = 'trace-open-';

interface Example { readonly text: string; readonly picture?: string }

/** A word from this unit that really uses the grapheme, pictured if possible (the stock example can spell it differently). */
function exampleFor(g: Grapheme, words: readonly Word[]): Example | undefined {
  const uses = words.filter((w) => w.graphemes.includes(g.id));
  const word = uses.find((w) => w.picture) ?? uses[0];
  if (word) return { text: word.text, picture: word.picture };
  const stock = g.phoneme ? PHONEME_BY_ID.get(g.phoneme)?.example : undefined;
  return stock ? { text: stock } : undefined;
}

/** With a grown-up listening, how long the "your turn" moment on the meet card waits for a tap before moving on. */
export const MEET_TURN_MS = 5000;

interface Listening { readonly wait: (ms: number) => Promise<MarkChoice> }

/**
 * Basic auto-presents each sound in turn: "letters make sounds", then sound, key word, tip; then the heart words.
 * In one-at-a-time mode (`only` is the shown sound's index) it presents just that sound, and the heart words after the last.
 */
function useBasicPresentation(audio: AudioPort, basic: boolean, unit: Unit, examples: readonly (Example | undefined)[], tips: readonly (SoundTip | undefined)[], only: number | null, listening: Listening | null) {
  const story = storyForUnit(unit.id);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    let live = true;
    const say = async (key: string) => live && (await audio.play(key)) !== 'interrupted';
    // "Your turn - say it!" after the sound: a grown-up can end it ("Said it") or replay the sound ("Try again"); it ends by itself.
    const turn = async (key: string): Promise<boolean> => {
      if (!listening) return true;
      await audio.play('instruction.say-it');
      for (;;) {
        const choice = await listening.wait(MEET_TURN_MS);
        if (!live) return false;
        if (choice !== 'again') return true;
        if (!(await say(key))) return false;
      }
    };
    const present = async (i: number): Promise<boolean> => {
      const g = GRAPHEMES.get(unit.focus[i] ?? '');
      if (!g || !live) return true;
      setActive(i);
      if (!(await say(graphemeAudioKey(g)))) return false;
      if (!(await turn(graphemeAudioKey(g)))) return false;
      const ex = examples[i];
      if (ex && !(await say(wordAudioKey(ex.text)))) return false;
      const tip = tips[i];
      return !tip || (await say(tipKey(tip.phoneme)));
    };
    const run = async () => {
      const first = only === null || only === 0;
      // "Here is a new sound. Tap the card…" only fits a unit that has sound cards (not compound words or sentences).
      if (!basic) { if (first && unit.focus.length > 0) await audio.play('instruction.meet'); return; }
      // The rule story, if the unit has one, comes first (once), then the sounds.
      if (first && story && !(await say(storyKey(story)))) return;
      if (first && unit.focus.length > 0 && !(await say('instruction.letters-make-sounds'))) return;
      for (const i of only === null ? unit.focus.keys() : [only]) if (!(await present(i))) return;
      if (only === null && live) setActive(-1);
      const last = only === null || only >= unit.focus.length - 1;
      if (last && unit.heartWords.length > 0 && (await say('instruction.heart-word'))) {
        for (const h of unit.heartWords) if (!(await say(wordAudioKey(h)))) return;
      }
    };
    void run();
    return () => { live = false; };
  }, [audio, basic, unit, examples, tips, only, listening, story]);
  return active;
}

/** More focus sounds than this in one unit (the five short vowels) and the card shows one sound at a time. */
export const ONE_AT_A_TIME_ABOVE = 4;

interface TipProps { readonly tip: SoundTip; readonly audio: AudioPort; readonly level: Level; readonly sound: string }

/** How to say the sound: the tip as text with a control that says it again (an icon on Basic, where it is also said automatically). */
function SayItTip({ tip, audio, level, sound }: TipProps) {
  return (
    <div className="meet__tip">
      <p className="meet__tip-text"><span className="meet__tip-label">How to say it</span>{tip.text}</p>
      <SpeakButton className="btn btn--soft btn--md meet__tip-btn" audio={audio} level={level} icon="👄" speak="instruction.label-hear-tip"
        aria-label={`Hear the tip again for ${sound}`} onClick={() => void audio.play(tipKey(tip.phoneme))}>Hear the tip again</SpeakButton>
    </div>
  );
}

interface SoundCardProps {
  readonly g: Grapheme; readonly example: Example | undefined; readonly tip: SoundTip | undefined; readonly now: boolean;
  readonly audio: AudioPort; readonly level: Level; readonly focus: readonly string[];
  /** Grown-up is listening: show the "your turn" line and the grown-up strip. */
  readonly onSaid?: () => void; readonly onAgain?: () => void;
  /** A single lowercase letter can be traced: opens the tracing panel. */
  readonly onTrace?: () => void;
}

/** One sound: the grapheme (tap to hear it), its key word with sound buttons, and how to say it. */
function SoundCard({ g, example, tip, now, audio, level, focus, onSaid, onAgain, onTrace }: SoundCardProps) {
  return (
    <article className={`meet__card ${now ? 'meet__card--now' : ''}`}>
      <button className="meet__grapheme" aria-label={`Hear the sound ${graphemeLabel(g.id)}`} onClick={() => void audio.play(graphemeAudioKey(g))}>
        <GraphemeView id={g.id} />
      </button>
      {onSaid && onAgain && (
        <>
          <p className="meet__turn"><span aria-hidden="true">🗣️ </span>Your turn — say it!</p>
          <GrownUpStrip onSaid={onSaid} onTryAgain={onAgain} />
        </>
      )}
      {example && level !== 'advanced' && (
        // Basic and Intermediate: the key word wears sound buttons (tap a mark for its sound, the word for all of it).
        <div className="meet__example">
          {example.picture && <span className="meet__picture" aria-hidden="true"><Picture emoji={example.picture} /></span>}
          <ChunkedWord word={example.text} audio={audio} level={level} focus={focus} className="meet__word" />
        </div>
      )}
      {example && level === 'advanced' && (
        <button className="meet__example" onClick={() => void audio.play(wordAudioKey(example.text))}>
          {example.picture && <span className="meet__picture" aria-hidden="true"><Picture emoji={example.picture} /></span>}
          {example.text}
        </button>
      )}
      {tip && <SayItTip tip={tip} audio={audio} level={level} sound={graphemeLabel(g.id)} />}
      {onTrace && (
        <SpeakButton id={`${TRACE_OPEN_PREFIX}${g.id}`} className="btn btn--soft btn--md meet__trace" audio={audio} level={level} icon="✍️" speak="instruction.label-trace"
          aria-label={`Trace the letter ${g.display}`} onClick={onTrace}>Trace it</SpeakButton>
      )}
    </article>
  );
}

/** "Sound 2 of 5": text for readers plus dots, so a child can see how far through the sounds they are. */
function SoundProgress({ at, total }: { readonly at: number; readonly total: number }) {
  return (
    <div className="meet__progress" role="status">
      <span className="meet__progress-text">Sound {at + 1} of {total}</span>
      <span className="meet__progress-dots" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <span key={i} className={i < at ? 'is-done' : i === at ? 'is-now' : ''} />)}
      </span>
    </div>
  );
}

export function MeetCard({ unit }: { readonly unit: Unit }) {
  const { audio } = useDeps();
  const advance = useApp((s) => s.advance);
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const graphemes = unit.focus.map((id) => GRAPHEMES.get(id)).filter((g) => g !== undefined);
  const [examples] = useState(() => unit.focus.map((id) => { const g = GRAPHEMES.get(id); return g ? exampleFor(g, unit.words) : undefined; }));
  // One "how to say it" tip per sound (none for sounds without a confusable partner, none repeated for ck after c, k).
  const tips = useMemo(() => tipsForFocus(unit.focus.map((id) => GRAPHEMES.get(id))), [unit]);
  // Crowded units (the five short vowels) show one sound at a time; the heart words come with the last sound.
  const oneAtATime = graphemes.length > ONE_AT_A_TIME_ABOVE;
  const [at, setAt] = useState(0);
  const [tracing, setTracing] = useState<Grapheme | null>(null);
  const closeTrace = () => {
    const id = tracing?.id;
    setTracing(null); audio.stopVoice();
    if (id) queueMicrotask(() => focusQuietly(`${TRACE_OPEN_PREFIX}${id}`));
  };
  const last = !oneAtATime || at >= graphemes.length - 1;
  const story = storyForUnit(unit.id);
  const listeningOn = useApp((s) => s.profile?.grownUpListening === true);
  const noteTryAgain = useApp((s) => s.noteTryAgain);
  const marks = useMarkWait();
  const { wait, choose, cancel } = marks;
  const listening = useMemo<Listening | null>(() => (listeningOn ? { wait } : null), [listeningOn, wait]);
  useEffect(() => cancel, [cancel]);
  const active = useBasicPresentation(audio, level === 'basic', unit, examples, tips, oneAtATime ? at : null, listening);
  // "Try again" records the sound; the presentation (if waiting) replays it, otherwise it plays here.
  const again = (g: Grapheme) => { noteTryAgain(g.id); if (!choose('again')) void audio.play(graphemeAudioKey(g)); };
  const shown = oneAtATime ? graphemes.slice(at, at + 1) : graphemes;
  return (
    <section className="meet">
      {unit.rule && <p className="meet__rule"><RichText text={unit.rule} /></p>}
      {story && <RuleStoryCard story={story} audio={audio} level={level} />}
      {oneAtATime && <SoundProgress at={at} total={graphemes.length} />}
      <div className="meet__cards">
        {shown.map((g) => {
          const i = unit.focus.indexOf(g.id);
          return <SoundCard key={g.id} g={g} example={examples[i]} tip={tips[i]} now={i === active} audio={audio} level={level} focus={unit.focus}
            {...(listeningOn ? { onSaid: () => void choose('said'), onAgain: () => again(g) } : {})}
            {...(traceLetter(g) ? { onTrace: () => setTracing(g) } : {})} />;
        })}
        {last && unit.heartWords.map((h) => <HeartCard key={h} word={h} audio={audio} />)}
      </div>
      {tracing && traceLetter(tracing) && <TracePanel key={tracing.id} grapheme={tracing} letter={traceLetter(tracing) as string} onClose={closeTrace} />}
      <div className="sticky-go">
        {/* A quiet way back for a child who tapped on too soon (not on the first sound). Listed before the main control, so
            the main control stays the same element and keyboard focus stays put when "Next sound" turns into "ready". */}
        {oneAtATime && at > 0 && (
          <SpeakButton className="btn btn--quiet btn--md meet__prev" audio={audio} level={level} icon="👈" speak="instruction.label-previous-sound"
            onClick={() => { setTracing(null); setAt(at - 1); }}>Previous sound</SpeakButton>
        )}
        {/* One control, so keyboard focus stays put when "Next sound" turns into the step's own continue button. */}
        <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon={last ? '▶' : '👉'}
          speak={last ? 'instruction.label-ready' : 'instruction.label-next-sound'}
          onClick={() => (last ? void advance() : (setTracing(null), setAt(at + 1)))}>{last ? 'I am ready to play' : 'Next sound'}</SpeakButton>
      </div>
    </section>
  );
}
