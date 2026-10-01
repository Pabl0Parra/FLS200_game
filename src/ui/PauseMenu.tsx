import type { Settings } from '../game/save';
import { SettingsPanel } from './Settings';

export function PauseMenu({
  onResume,
  onQuit,
  settings,
  onSettings,
}: {
  onResume: () => void;
  onQuit: () => void;
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
}) {
  return (
    <div className="overlay dim">
      <div className="panel">
        <h2>Paused</h2>
        <button className="primary" onClick={onResume}>
          Resume
        </button>
        <SettingsPanel settings={settings} onChange={onSettings} />
        <button onClick={onQuit}>Quit</button>
      </div>
    </div>
  );
}
