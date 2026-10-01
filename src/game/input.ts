import type { BuoyIntent } from './entities/buoyModel';
import { INPUT, VIEW } from './tuning';

/* Keyboard (Phaser) and touch (React via the bus) both write here. */

export interface InputState {
  left: boolean;
  right: boolean;
  pointerX: number | null;
  jumpBuf: number;
  diveBuf: number;
}

export const createInput = (): InputState => ({
  left: false,
  right: false,
  pointerX: null,
  jumpBuf: 0,
  diveBuf: 0,
});

export function pressJump(s: InputState): void {
  s.jumpBuf = INPUT.jumpBuffer;
}

export function pressDive(s: InputState): void {
  s.diveBuf = INPUT.diveBuffer;
}

/** Call after the buoy step, so every press is seen on at least one frame. */
export function tickInput(s: InputState, dt: number): void {
  s.jumpBuf = Math.max(0, s.jumpBuf - dt);
  s.diveBuf = Math.max(0, s.diveBuf - dt);
}

/** On resume: nothing pressed during a pause may fire afterwards. */
export function clearBuffers(s: InputState): void {
  s.left = false;
  s.right = false;
  s.pointerX = null;
  s.jumpBuf = 0;
  s.diveBuf = 0;
}

export function toIntent(s: InputState): BuoyIntent {
  return {
    axis: (s.right ? 1 : 0) - (s.left ? 1 : 0),
    pointerX: s.pointerX,
    jump: s.jumpBuf > 0,
    dive: s.diveBuf > 0,
  };
}

/** DOM client x over the (FIT-scaled) canvas → logical x in 0..VIEW.width. */
export function clientToLogicalX(clientX: number, rect: { left: number; width: number }): number {
  if (rect.width <= 0) return VIEW.width / 2;
  const x = ((clientX - rect.left) / rect.width) * VIEW.width;
  return Math.min(VIEW.width, Math.max(0, x));
}
