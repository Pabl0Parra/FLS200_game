import { describe, expect, it } from 'vitest';
import { NO_FLAGS, parseDebugFlags, wantsAutostart } from './debug';

describe('parseDebugFlags', () => {
  it('returns no flags for an empty query', () => {
    expect(parseDebugFlags('')).toEqual(NO_FLAGS);
  });

  it('reads every flag', () => {
    expect(parseDebugFlags('?level=2&phase=storm&god=1&speed=2')).toEqual({
      level: 2,
      phase: 'storm',
      god: true,
      speed: 2,
    });
  });

  it('rejects non-integer, zero and huge levels', () => {
    for (const q of ['?level=abc', '?level=0', '?level=-1', '?level=1.5', '?level=100', '?level=']) {
      expect(parseDebugFlags(q).level).toBeNull();
    }
  });

  it('accepts phases case-insensitively and rejects unknown ones', () => {
    expect(parseDebugFlags('?phase=NIGHT').phase).toBe('night');
    expect(parseDebugFlags('?phase=sunset').phase).toBeNull();
  });

  it('only accepts 1 or true for god', () => {
    expect(parseDebugFlags('?god=true').god).toBe(true);
    expect(parseDebugFlags('?god=yes').god).toBe(false);
    expect(parseDebugFlags('?god=0').god).toBe(false);
  });

  it('defaults bad speeds to 1 and clamps extremes to 0.1..4', () => {
    expect(parseDebugFlags('?speed=0').speed).toBe(1);
    expect(parseDebugFlags('?speed=-2').speed).toBe(1);
    expect(parseDebugFlags('?speed=fast').speed).toBe(1);
    expect(parseDebugFlags('?speed=999').speed).toBe(4);
    expect(parseDebugFlags('?speed=0.01').speed).toBe(0.1);
  });
});

describe('wantsAutostart', () => {
  it('autostarts when a level or phase is forced', () => {
    expect(wantsAutostart(parseDebugFlags('?level=1'))).toBe(true);
    expect(wantsAutostart(parseDebugFlags('?phase=day'))).toBe(true);
    expect(wantsAutostart(parseDebugFlags('?god=1&speed=2'))).toBe(false);
  });
});
