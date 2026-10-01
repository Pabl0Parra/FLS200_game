import { useState, type PointerEvent } from 'react';
import { bus } from '../game/bus';
import { clientToLogicalX } from '../game/input';

/** Drag anywhere to steer; HOP / DIVE buttons and a pause button. Only on coarse pointers. */
export function TouchControls({ onPause }: { onPause: () => void }) {
  const [coarse] = useState(() => Boolean(window.matchMedia?.('(pointer: coarse)').matches));
  if (!coarse) return null;

  const steer = (e: PointerEvent) => {
    const canvas = document.querySelector('#game canvas');
    if (!canvas) return;
    bus.emit('input:move', { pointerX: clientToLogicalX(e.clientX, canvas.getBoundingClientRect()) });
  };
  const release = () => bus.emit('input:move', { pointerX: null });

  return (
    <div className="touch">
      <div
        className="touch-drag"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          steer(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons) steer(e);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      />
      <button className="touch-pause" aria-label="Pause" onClick={onPause}>
        ❚❚
      </button>
      <div className="touch-buttons">
        <button onPointerDown={() => bus.emit('input:dive')}>DIVE</button>
        <button onPointerDown={() => bus.emit('input:hop')}>HOP</button>
      </div>
    </div>
  );
}
