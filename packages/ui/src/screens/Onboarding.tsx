import { useEffect, useState } from 'react';
import { OWL_COLOURS, type Level } from '@phonix/core';
import { Button } from '../components/Button';
import { Owl } from '../components/Owl';
import { SpeakButton } from '../components/SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import { Welcome } from './Welcome';
import './Onboarding.css';

const LEVEL_TEXT: Record<Level, string> = {
  basic: 'Basic: listening and first letters',
  intermediate: 'Intermediate: magic e and vowel teams',
  advanced: 'Advanced: long words and stories',
};

export function Onboarding() {
  const { audio } = useDeps();
  const createProfile = useApp((s) => s.createProfile);
  const go = useApp((s) => s.go);
  const [colour, setColour] = useState<(typeof OWL_COLOURS)[number]>('peach');
  const suggested = useApp((s) => s.suggestedLevel);
  const [level, setLevel] = useState<Level>(suggested ?? 'basic');
  const [name, setName] = useState('');
  // A fresh install (no explorer yet) opens with the welcome pages; adding another child goes straight to setup.
  const welcomed = useApp((s) => s.welcomeSeen || s.profiles.length > 0);
  const seeWelcome = useApp((s) => s.seeWelcome);

  useEffect(() => { if (welcomed) void audio.play('instruction.welcome'); }, [audio, welcomed]);

  if (!welcomed) return <Welcome onDone={seeWelcome} />;
  return (
    <main className="screen onboarding">
      <Owl colour={colour} mood="happy" size={160} label="Your owl friend" />
      <h1>Hello! Let us meet your owl</h1>
      <fieldset>
        <legend>Pick your owl</legend>
        <div className="onboarding__row">
          {OWL_COLOURS.map((c) => (
            <label key={c} className={`chip owl-pick ${colour === c ? 'chip--on' : ''}`}>
              <input type="radio" name="owl" value={c} checked={colour === c} className="visually-hidden"
                onChange={() => { setColour(c); if (level === 'basic') void audio.play(`instruction.owl-${c}`); }} />
              <Owl colour={c} mood={colour === c ? 'happy' : 'idle'} size={80} label="" /> <span>{c} owl</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Where do you want to start?</legend>
        {(Object.keys(LEVEL_TEXT) as Level[]).map((l) => (
          <label key={l} className={`chip chip--wide ${level === l ? 'chip--on' : ''}`}>
            <input type="radio" name="level" value={l} checked={level === l} onChange={() => setLevel(l)} className="visually-hidden" />
            {LEVEL_TEXT[l]}
          </label>
        ))}
        <Button variant="quiet" size="md" onClick={() => go({ name: 'placement' })}>Not sure? Try a two minute sound check</Button>
      </fieldset>
      <label className="onboarding__name">Your name (you can skip this)
        <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} autoComplete="off" />
      </label>
      <div className="sticky-go">
        <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon="▶" speak="instruction.label-start"
          onClick={() => void createProfile({ name, owlColour: colour, level })}>Start my adventure</SpeakButton>
      </div>
    </main>
  );
}
