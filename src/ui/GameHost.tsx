import { useEffect, useRef } from 'react';
import { bus } from '../game/bus';

/** Mounts Phaser once. The game module is lazy-loaded, so React StrictMode's
    mount → unmount → mount cancels the first load before any game exists. */
export function GameHost({ onReady }: { onReady: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);

  useEffect(() => {
    onReadyRef.current = onReady;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let destroy: (() => void) | null = null;
    const offReady = bus.on('boot:ready', () => onReadyRef.current());
    void import('../game/config').then(({ createGame }) => {
      if (!cancelled) destroy = createGame(host);
    });
    return () => {
      cancelled = true;
      offReady();
      destroy?.();
    };
  }, []);

  return <div id="game" ref={hostRef} className="game-host" />;
}
