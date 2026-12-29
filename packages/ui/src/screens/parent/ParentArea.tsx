import { useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../../components/Button';
import { useApp } from '../../state/AppProvider';
import { BackupReminder } from './BackupReminder';
import { ClassTab } from './ClassTab';
import { HelpTab } from './HelpTab';
import { DiagnosticsTab } from './DiagnosticsTab';
import { PrivacyTab } from './PrivacyTab';
import { ProfilesTab } from './ProfilesTab';
import { ProgressTab } from './ProgressTab';
import { ReportTab } from './ReportTab';
import { SettingsTab } from './SettingsTab';
import './parent.css';

const TABS = [
  { id: 'progress', label: 'Progress', Panel: ProgressTab },
  { id: 'class', label: 'Class', Panel: ClassTab },
  { id: 'settings', label: 'Settings', Panel: SettingsTab },
  { id: 'profiles', label: 'Explorers', Panel: ProfilesTab },
  { id: 'help', label: 'How to help', Panel: HelpTab },
  { id: 'privacy', label: 'Privacy', Panel: PrivacyTab },
  { id: 'report', label: 'Report', Panel: ReportTab },
  { id: 'diagnostics', label: 'Diagnostics', Panel: DiagnosticsTab },
] as const;

function targetIndex(key: string, i: number): number {
  const last = TABS.length - 1;
  if (key === 'ArrowRight') return i === last ? 0 : i + 1;
  if (key === 'ArrowLeft') return i === 0 ? last : i - 1;
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  return -1;
}

export function ParentArea() {
  const go = useApp((s) => s.go);
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const target = targetIndex(e.key, i);
    if (target < 0) return;
    e.preventDefault();
    setActive(target);
    tabRefs.current[target]?.focus();
  };
  const openTab = (id: (typeof TABS)[number]['id']) => setActive(TABS.findIndex((t) => t.id === id));
  const current = TABS[active] ?? TABS[0];
  const { Panel } = current;
  return (
    <main className="screen parent">
      <header className="row"><h1>For grown-ups</h1><Button variant="quiet" size="md" onClick={() => go({ name: 'profiles' })}>Done</Button></header>
      <p className="parent__pointer">Sitting with your child? <button type="button" className="parent__link" onClick={() => openTab('help')}>Read How to help</button> for a few quick tips.</p>
{current.id !== 'privacy' && <BackupReminder onOpen={() => openTab('privacy')} />}
      <div role="tablist" aria-label="Parent sections" className="parent__tabs">
        {TABS.map((t, i) => (
          <button key={t.id} ref={(el) => { tabRefs.current[i] = el; }} role="tab" id={`tab-${t.id}`} aria-selected={i === active}
            aria-controls={`panel-${t.id}`} tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)} onKeyDown={(e) => onKey(e, i)}>{t.label}</button>
        ))}
      </div>
      <section role="tabpanel" id={`panel-${current.id}`} aria-labelledby={`tab-${current.id}`}><Panel /></section>
    </main>
  );
}
