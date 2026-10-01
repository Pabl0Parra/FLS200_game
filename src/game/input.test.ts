import { describe, expect, it } from 'vitest';
import { clearBuffers, clientToLogicalX, createInput, pressDive, pressJump, tickInput, toIntent } from './input';
import { INPUT, VIEW } from './tuning';

describe('input', () => {
  it('cancels opposite keys', () => {
    const s = createInput();
    s.left = true;
    s.right = true;
    expect(toIntent(s).axis).toBe(0);
    s.left = false;
    expect(toIntent(s).axis).toBe(1);
  });

  it('buffers a hop press for the buffer window', () => {
    const s = createInput();
    pressJump(s);
    expect(toIntent(s).jump).toBe(true);
    tickInput(s, INPUT.jumpBuffer / 2);
    expect(toIntent(s).jump).toBe(true);
    tickInput(s, INPUT.jumpBuffer);
    expect(toIntent(s).jump).toBe(false);
  });

  it('buffers dives separately', () => {
    const s = createInput();
    pressDive(s);
    expect(toIntent(s)).toMatchObject({ dive: true, jump: false });
  });

  it('clearBuffers drops presses made while paused', () => {
    const s = createInput();
    pressJump(s);
    pressDive(s);
    s.pointerX = 300;
    s.left = true;
    clearBuffers(s);
    expect(toIntent(s)).toEqual({ axis: 0, pointerX: null, jump: false, dive: false });
  });

  it('maps client x on the letterboxed canvas to logical x', () => {
    const rect = { left: 100, width: 480 };
    expect(clientToLogicalX(100, rect)).toBe(0);
    expect(clientToLogicalX(340, rect)).toBe(VIEW.width / 2);
    expect(clientToLogicalX(5000, rect)).toBe(VIEW.width);
    expect(clientToLogicalX(0, rect)).toBe(0);
    expect(clientToLogicalX(50, { left: 0, width: 0 })).toBe(VIEW.width / 2);
  });
});
