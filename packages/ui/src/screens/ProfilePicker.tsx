import { useState } from 'react';
import { Button } from '../components/Button';
import { Owl } from '../components/Owl';
import { ParentGate } from '../components/ParentGate';
import { useApp } from '../state/AppProvider';
import './ProfilePicker.css';

export function ProfilePicker() {
  const profiles = useApp((s) => s.profiles);
  const selectProfile = useApp((s) => s.selectProfile);
  const go = useApp((s) => s.go);
  const [gate, setGate] = useState(false);

  return (
    <main className="screen picker">
      <h1>Who is learning today?</h1>
      <ul className="picker__list">
        {profiles.map((p) => (
          <li key={p.id}>
            <button className="picker__card" onClick={() => void selectProfile(p.id)}>
              <Owl colour={p.owlColour} mood="idle" size={88} label="" />
              <span>{p.name || `${p.owlColour} owl`}</span>
            </button>
          </li>
        ))}
      </ul>
      <Button variant="soft" onClick={() => go({ name: 'onboarding' })}>Add an explorer</Button>
      <div className="row">
        <Button variant="quiet" size="md" onClick={() => go({ name: 'word', word: '' })}>Sound out a word</Button>
        <Button variant="quiet" size="md" onClick={() => setGate(true)}>Grown-ups</Button>
      </div>
      {gate && <ParentGate onPass={() => go({ name: 'parent' })} onCancel={() => setGate(false)} />}
    </main>
  );
}
