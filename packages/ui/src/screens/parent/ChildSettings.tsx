import { shortLessonsOn, themeOf, type Profile } from '@phonix/core';
import { useApp } from '../../state/AppProvider';
import { useGuarded } from './useGuarded';
import { MicCheckSetting } from './MicCheckSetting';

/** Per-explorer lesson settings: short lessons, and "I sit with my child" (the grown-up marks what the child says). */
export function ChildSettings({ profile }: { readonly profile: Profile }) {
  const updateProfile = useApp((s) => s.updateProfile);
  const { run, alert } = useGuarded('explorer settings');
  const who = profile.name || `${profile.owlColour} owl`;
  return (
    <fieldset className="parent__child-settings">
      <legend>Lesson settings for {who}</legend>
      <label>
        <input type="checkbox" checked={shortLessonsOn(profile)} onChange={(e) => void run(() => updateProfile(profile.id, { shortLessons: e.target.checked }))} />
        <span>Short lessons <small>(one quick round of speed sounds, a shorter sound hunt and one game. The check stays the same. On by default for Basic.)</small></span>
      </label>
      <label>
        <input type="checkbox" checked={profile.grownUpListening === true} onChange={(e) => void run(() => updateProfile(profile.id, { grownUpListening: e.target.checked }))} />
        <span>I sit with my child — let me mark what they say <small>(adds "Your turn — say it!" with Said it and Try again buttons for you. Nothing is scored.)</small></span>
      </label>
      <MicCheckSetting profile={profile} />
      <fieldset className="parent__theme">
        <legend>Look</legend>
        {([['playful', 'Playful (ages 4-8)'], ['calm', 'Calm (ages 9-12)']] as const).map(([value, label]) => (
          <label key={value}>
            <input type="radio" name={`theme-${profile.id}`} checked={themeOf(profile) === value}
              onChange={() => void run(() => updateProfile(profile.id, { theme: value }))} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      {alert}
    </fieldset>
  );
}
