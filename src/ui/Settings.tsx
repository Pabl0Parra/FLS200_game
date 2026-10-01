import type { Settings } from '../game/save';

export function SettingsPanel({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}) {
  return (
    <fieldset className="settings">
      <legend>Settings</legend>
      <label>
        <input type="checkbox" checked={settings.muted} onChange={(e) => onChange({ muted: e.target.checked })} />
        Mute (M)
      </label>
      <label>
        <input
          type="checkbox"
          checked={settings.reduceMotion}
          onChange={(e) => onChange({ reduceMotion: e.target.checked })}
        />
        Reduce motion
      </label>
    </fieldset>
  );
}
