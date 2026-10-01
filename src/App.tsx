import { useCallback } from 'react';
import { bus } from './game/bus';
import { getDebugFlags, wantsAutostart } from './game/debug';
import { GameHost } from './ui/GameHost';

function App() {
  const onReady = useCallback(() => {
    const flags = getDebugFlags();
    if (wantsAutostart(flags)) bus.emit('game:start', { fromCheckpoint: false, level: flags.level ?? 1 });
  }, []);

  return (
    <div className="stage">
      <GameHost onReady={onReady} />
    </div>
  );
}

export default App;
