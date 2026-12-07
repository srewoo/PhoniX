import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { Owl } from '../components/Owl';
import { ParentGate } from '../components/ParentGate';
import { useTone } from '../components/tone';
import { useApp, useDeps } from '../state/AppProvider';

export function RestScreen() {
  const { audio } = useDeps();
  const profile = useApp((s) => s.profile);
  const go = useApp((s) => s.go);
  const extendSession = useApp((s) => s.extendSession);
  const tone = useTone();
  const [gate, setGate] = useState(false);
  useEffect(() => { audio.stopMusic(); void audio.play('instruction.rest'); }, [audio]);
  return (
    <main className="screen screen--centre">
      {profile && <Owl colour={profile.owlColour} mood="thinking" size={160} label={tone('restOwl')} />}
      <h1>Time for a rest</h1>
      <p>{tone('restLine')}</p>
      <Button variant="quiet" size="md" onClick={() => setGate(true)}>Grown-ups: allow more time</Button>
      {gate && (
        <ParentGate
          onPass={() => { extendSession(); go({ name: 'map' }); }}
          onCancel={() => setGate(false)}
        />
      )}
    </main>
  );
}
