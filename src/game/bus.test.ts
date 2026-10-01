import { describe, expect, it, vi } from 'vitest';
import { Bus } from './bus';

interface TestEvents {
  ping: void;
  move: { x: number };
}

describe('Bus', () => {
  it('delivers payloads to subscribers', () => {
    const bus = new Bus<TestEvents>();
    const seen: number[] = [];
    bus.on('move', ({ x }) => seen.push(x));
    bus.emit('move', { x: 3 });
    expect(seen).toEqual([3]);
  });

  it('supports payload-less events', () => {
    const bus = new Bus<TestEvents>();
    const h = vi.fn();
    bus.on('ping', h);
    bus.emit('ping');
    expect(h).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes through the returned function and through off()', () => {
    const bus = new Bus<TestEvents>();
    const a = vi.fn();
    const b = vi.fn();
    const offA = bus.on('ping', a);
    bus.on('ping', b);
    offA();
    bus.off('ping', b);
    bus.emit('ping');
    expect(a).not.toHaveBeenCalled();
    expect(b).not.toHaveBeenCalled();
    expect(bus.listenerCount('ping')).toBe(0);
  });

  it('counts listeners per event', () => {
    const bus = new Bus<TestEvents>();
    bus.on('ping', () => {});
    bus.on('ping', () => {});
    bus.on('move', () => {});
    expect(bus.listenerCount('ping')).toBe(2);
    expect(bus.listenerCount('move')).toBe(1);
  });

  it('lets a handler unsubscribe itself mid-emit without skipping others', () => {
    const bus = new Bus<TestEvents>();
    const later = vi.fn();
    const off = bus.on('ping', () => off());
    bus.on('ping', later);
    bus.emit('ping');
    expect(later).toHaveBeenCalledTimes(1);
    expect(bus.listenerCount('ping')).toBe(1);
  });

  it('emitting with no listeners is a no-op', () => {
    const bus = new Bus<TestEvents>();
    expect(() => bus.emit('ping')).not.toThrow();
  });

  it('clear() removes everything', () => {
    const bus = new Bus<TestEvents>();
    bus.on('ping', () => {});
    bus.clear();
    expect(bus.listenerCount('ping')).toBe(0);
  });
});
