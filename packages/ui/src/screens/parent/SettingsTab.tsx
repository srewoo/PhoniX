import { DEFAULT_LANGUAGE, hasLanguageChoice, LANGUAGES, type LanguageRegistry } from '@phonix/core';
import { useApp } from '../../state/AppProvider';
import { useGuarded } from './useGuarded';

const SESSION_CHOICES = [null, 10, 15, 20, 30] as const;

/** `languages` is injectable for tests; with one language registered (today) the choice is hidden. */
export function SettingsTab({ languages = LANGUAGES }: { readonly languages?: LanguageRegistry } = {}) {
  const household = useApp((s) => s.household);
  const updateHousehold = useApp((s) => s.updateHousehold);
  const { run, alert } = useGuarded('settings');
  const update = (patch: Parameters<typeof updateHousehold>[0]) => run(() => updateHousehold(patch));
  return (
    <form className="parent__form" onSubmit={(e) => e.preventDefault()}>
      {hasLanguageChoice(languages) && (
        <fieldset><legend>Teaching language</legend>
          {languages.map((l) => (
            <label key={l.id}><input type="radio" name="language" checked={(household.language ?? DEFAULT_LANGUAGE) === l.id} onChange={() => void update({ language: l.id })} /> {l.name}</label>
          ))}
        </fieldset>
      )}
      <fieldset><legend>Accent for sounds</legend>
        {(['us', 'uk'] as const).map((a) => (
          <label key={a}><input type="radio" name="accent" checked={household.accent === a} onChange={() => void update({ accent: a })} /> {a === 'us' ? 'US English' : 'UK English'}</label>
        ))}
      </fieldset>
      <fieldset><legend>Daily adventures</legend>
        {([1, 2, 3] as const).map((n) => (
          <label key={n}><input type="radio" name="goal" checked={household.dailyGoal === n} onChange={() => void update({ dailyGoal: n })} /> {n} per day</label>
        ))}
      </fieldset>
      <label>Session time limit
        <select value={household.sessionMinutes ?? ''} onChange={(e) => void update({ sessionMinutes: e.target.value ? Number(e.target.value) : null })}>
          {SESSION_CHOICES.map((m) => <option key={m ?? 'none'} value={m ?? ''}>{m ? `${m} minutes` : 'No limit'}</option>)}
        </select>
      </label>
      <label>Music volume
        <input type="range" min={0} max={1} step={0.1} value={household.musicVolume} onChange={(e) => void update({ musicVolume: Number(e.target.value) })} />
      </label>
      <label>Sound effects volume
        <input type="range" min={0} max={1} step={0.1} value={household.sfxVolume} onChange={(e) => void update({ sfxVolume: Number(e.target.value) })} />
      </label>
      {alert}
    </form>
  );
}
