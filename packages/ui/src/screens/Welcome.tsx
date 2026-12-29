import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { Owl } from '../components/Owl';
import { TEACHER } from '../components/OwlItems';
import { useDeps } from '../state/AppProvider';
import './Welcome.css';

interface Page {
  readonly title: string;
  readonly points: readonly string[];
  /** Spoken version of the page ("Read it to me"). */
  readonly speak: string;
}

/** Shown once on a fresh install, before the first explorer is set up. Written for the grown-up; the child can listen. */
export const WELCOME_PAGES: readonly Page[] = [
  {
    title: 'Welcome to PhoniX',
    points: [
      'PhoniX teaches children aged 4 to 12 to read with phonics: the sounds letters make, and how to blend them into words.',
      'Every word and sound is spoken, so your child can play before they can read.',
      'No ads, no accounts. Progress stays on this device.',
    ],
    speak: 'instruction.welcome-what',
  },
  {
    title: 'How to use it',
    points: [
      'Pick an owl and a starting level. Not sure? Try the two minute sound check.',
      'Play one short lesson a day, about four minutes: meet a sound, play a game, then a quick check.',
      'Tap the ear button to hear anything again.',
      'Grown-ups: tap "Grown-ups" on the explorer screen for progress, settings and tips.',
    ],
    speak: 'instruction.welcome-how',
  },
  {
    title: 'How it helps your child',
    points: [
      'Skills come in the order schools teach them: listening, letter sounds, blending, spelling, then reading stories.',
      'Sounds your child finds hard come back for practice at the right time.',
      'Ten minutes a day, with you nearby when you can, makes the biggest difference. See "How to help" in the grown-ups area.',
    ],
    speak: 'instruction.welcome-help',
  },
];

export function Welcome({ onDone }: { readonly onDone: () => void }) {
  const { audio } = useDeps();
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const page = WELCOME_PAGES[index] as Page;
  const last = index === WELCOME_PAGES.length - 1;

  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) heading.current?.focus(); // after Next/Back, keyboard and screen-reader users land on the new title
    moved.current = true;
    return () => audio.stopVoice();
  }, [index, audio]);

  return (
    <main className="screen welcome" aria-labelledby="welcome-title">
      <Owl colour="peach" mood="happy" size={144} items={TEACHER} label="" />
      <p className="welcome__step">Page {index + 1} of {WELCOME_PAGES.length}</p>
      <h1 id="welcome-title" ref={heading} tabIndex={-1}>{page.title}</h1>
      <ul className="welcome__points">{page.points.map((p) => <li key={p}>{p}</li>)}</ul>
      <Button variant="soft" size="md" onClick={() => void audio.play(page.speak)}>🔊 Read it to me</Button>
      <div className="welcome__nav">
        {index > 0 && <Button variant="quiet" size="md" onClick={() => setIndex(index - 1)}>Back</Button>}
        {!last && <Button variant="quiet" size="md" onClick={onDone}>Skip</Button>}
        <Button variant="primary" size="lg" onClick={() => (last ? onDone() : setIndex(index + 1))}>{last ? 'Set up my child' : 'Next'}</Button>
      </div>
    </main>
  );
}
