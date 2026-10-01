import type { Settings } from '../game/save';
import { SettingsPanel } from './Settings';

export function TitleScreen({
  ready,
  hi,
  onStart,
  settings,
  onSettings,
}: {
  ready: boolean;
  hi: number;
  onStart: () => void;
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
}) {
  return (
    <div className="overlay">
      <div className="panel">
        <h1>BUOY DEFENDER</h1>
        <p className="tag">Offshore LIDAR survey · v3</p>
        <button className="primary" disabled={!ready} onClick={onStart}>
          {ready ? 'Start' : 'Loading…'}
        </button>
        <p className="hi">HI {hi}</p>
        <SettingsPanel settings={settings} onChange={onSettings} />
        <p className="keys">← → sail · ↑ / Space hop · ↓ dive · P pause · M mute</p>
      </div>
    </div>
  );
}
