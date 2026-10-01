import { useCallback, useEffect, useRef, useState } from 'react';
import { bus, type HudState } from './game/bus';
import { getDebugFlags, wantsAutostart } from './game/debug';
import { loadSave, writeSave, type SaveData, type Settings } from './game/save';
import { GameHost } from './ui/GameHost';
import { Hud } from './ui/Hud';
import { PauseMenu } from './ui/PauseMenu';
import { TitleScreen } from './ui/TitleScreen';
import { TouchControls } from './ui/TouchControls';
import './ui/ui.css';

type Screen = 'title' | 'playing' | 'paused';

function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<Screen>('title');
  const [ready, setReady] = useState(false);
  const [hud, setHud] = useState<HudState | null>(null);
  const screenRef = useRef<Screen>('title');

  const go = useCallback((next: Screen) => {
    screenRef.current = next;
    setScreen(next);
  }, []);

  const start = useCallback(
    (level: number) => {
      bus.emit('game:start', { fromCheckpoint: false, level });
      go('playing');
    },
    [go],
  );

  const pause = useCallback(() => {
    if (screenRef.current !== 'playing') return;
    bus.emit('game:pause');
    go('paused');
  }, [go]);

  const resume = useCallback(() => {
    if (screenRef.current !== 'paused') return;
    bus.emit('game:resume');
    go('playing');
  }, [go]);

  const quit = useCallback(() => {
    bus.emit('game:quit');
    setHud(null);
    go('title');
  }, [go]);

  const onReady = useCallback(() => {
    setReady(true);
    const flags = getDebugFlags();
    if (wantsAutostart(flags)) start(flags.level ?? 1);
  }, [start]);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setSave((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }, []);

  useEffect(() => {
    writeSave(save);
  }, [save]);

  useEffect(() => {
    bus.emit('settings:change', save.settings);
  }, [save.settings]);

  useEffect(() => bus.on('hud:update', setHud), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (screenRef.current === 'playing') pause();
        else if (screenRef.current === 'paused') resume();
      } else if (e.code === 'KeyM') {
        setSave((s) => ({ ...s, settings: { ...s.settings, muted: !s.settings.muted } }));
      }
    };
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pause, resume]);

  return (
    <div className="stage">
      <GameHost onReady={onReady} />
      {screen !== 'title' && hud && <Hud hud={hud} hi={save.hi} />}
      {screen === 'playing' && <TouchControls onPause={pause} />}
      {screen === 'title' && (
        <TitleScreen
          ready={ready}
          hi={save.hi}
          onStart={() => start(1)}
          settings={save.settings}
          onSettings={setSettings}
        />
      )}
      {screen === 'paused' && (
        <PauseMenu onResume={resume} onQuit={quit} settings={save.settings} onSettings={setSettings} />
      )}
    </div>
  );
}

export default App;
