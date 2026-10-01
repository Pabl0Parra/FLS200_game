# BUOY DEFENDER v3.0 Phase 1 (Foundation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the v3 skeleton (React shell + Phaser 4 canvas joined by a typed bus) with a playable yellow LIDAR buoy that sails, hops, double-jumps, dives, and auto-fires its laser over a swelling sea, with saves, sprite slots and debug flags in place.

**Architecture:** React owns screens, HUD, settings and saves; Phaser owns the canvas and gameplay. They talk only through `src/game/bus.ts`. All gameplay rules that can be pure (buoy motion, laser patterns, water height, input buffering, save parsing, flag parsing, sprite-slot resolution) live in Phaser-free modules that Vitest runs in Node; Phaser classes are thin views over them.

**Tech Stack:** Vite 8, React 19, TypeScript 6, Phaser 4.2.1 (Arcade physics), Vitest 5, Playwright 1.63.

**Spec:** `docs/superpowers/specs/2026-09-30-buoy-defender-v3-design.md` (this plan implements §10 build phase 1; read §2 first).

**This is plan 1 of 8.** Phases 2 to 8 each get their own plan, written when the previous phase is playable.

**Deliberate small extensions to the spec's bus (§2):**
- `boot:ready` (Phaser → React): the Start button stays disabled until textures exist.
- `game:start` carries `level` as well as `fromCheckpoint`: React owns the save, so it decides the level.
- `hud:update` carries only the Phase 1 fields (`hp, maxHp, score, level, laser, diveCharge`); later phases add fields.

## Global Constraints

- Phaser dependency: `phaser@^4.2.1`. Renderer `Phaser.AUTO`. Logical resolution **960×540**, scale mode `Phaser.Scale.FIT`, `autoCenter: Phaser.Scale.CENTER_BOTH`.
- "Phaser scenes" (Boot, Preload, Sea) and "backscenes" (Night, Storm, Port) are never mixed in names or comments.
- Neither side reaches into the other's internals: React ⇄ Phaser communication goes only through `bus.ts`.
- These modules must **not** import `phaser` (they run in Vitest/Node): `tuning.ts`, `clock.ts`, `bus.ts`, `save.ts`, `debug.ts`, `input.ts`, `world/water.ts`, `world/palettes.ts`, `assets/manifest.ts`, `assets/placeholders.ts`, `entities/buoyModel.ts`, `systems/laser.ts`.
- Every balance number lives in `src/game/tuning.ts`.
- HUD updates are throttled to **8 per second**.
- Frame delta is clamped to **≤ 33 ms** before any gameplay step.
- Save key is `buoy-defender:v3`; the v2 key (`buoy-defender:v1`) is ignored. Corrupt data → defaults, never throws.
- Gameplay code refers to sprites only by slot key. A missing sprite renders its placeholder under the same key.
- Debug URL flags (`?level=&phase=&god=&speed=`) are active only when `import.meta.env.DEV` is true.
- `src/components/BuoyDefender.tsx` stays in the tree untouched (reference until Phase 2, deleted in Phase 8). DREADNOUGHT's sprite (`M3_SRC`) is **not** extracted.
- tsconfig rules in force: `verbatimModuleSyntax` (type-only imports use `import type`), `erasableSyntaxOnly` (no `enum`, no constructor parameter properties), `noUnusedLocals/Parameters` (prefix unused params with `_`).
- Every commit message ends with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **React StrictMode double-mount, and Start → Quit → Start:** there must be exactly one canvas and one set of bus listeners; nothing doubles (hops, HUD updates). Pinned by Task 11 tests "boots to title with a single canvas" and "start, quit, start keeps one canvas and one set of listeners".
2. **Long frames (backgrounded tab, debugger pause, slow device):** a 5-second delta must be treated as 33 ms, and a fast-falling buoy must land on the water, never pass through it. Pinned by Task 1 `clock.test.ts` and Task 7 "never tunnels through the water on a clamped long frame".
3. **Hostile storage:** private-mode `localStorage` that throws, garbage JSON, wrong field types, negative numbers, and old v2 saves all load as defaults, field by field, without throwing. Pinned by Task 3 `save.test.ts`.
4. **A misnamed sprite dropped into `src/assets/sprites/`** (`Buoy.png`, `buoy.PNG`, `bouy.png`) must not be silently ignored: it is reported as unmatched in the dev warning, and the repo test suite fails on it. Pinned by Task 6 "every file in src/assets/sprites belongs to a slot" and `resolveSlotUrls` "reports files that match no slot".
5. **Garbage debug flags** (`?level=abc`, `?level=0`, `?speed=0`, `?speed=999`, `?phase=NIGHT`, `?god=yes`) fall back to safe values or clamp, and the game runs normally. Pinned by Task 4 `debug.test.ts`.

---

## File map

| File | Responsibility |
|---|---|
| `src/game/tuning.ts` | All Phase 1 balance numbers and dimensions |
| `src/game/clock.ts` | Frame-delta clamp → seconds |
| `src/game/bus.ts` | Typed event bus + event map + `HudState` |
| `src/game/save.ts` | Versioned localStorage save, defensive parsing |
| `src/game/debug.ts` | Dev URL flags, `window.__BUOY__` test hook typing |
| `src/game/input.ts` | Keyboard/touch input state with hop/dive buffers |
| `src/game/world/water.ts` | Swell height/slope (pure) |
| `src/game/world/palettes.ts` | Three level palettes, `hexToInt` |
| `src/game/world/sky.ts` | Sky gradient texture + sun (Phaser) |
| `src/game/assets/manifest.ts` | Sprite slots, `resolveSlotUrls` |
| `src/game/assets/placeholders.ts` | Code-drawn fallback per slot |
| `src/assets/sprites/*.png`, `SPRITES.md` | Extracted v2 art + slot docs |
| `scripts/extract-v2-sprites.mjs` | One-off base64 → PNG extraction |
| `src/game/entities/buoyModel.ts` | Pure buoy motion: sail, hop, air jump, dive, ride |
| `src/game/entities/Buoy.ts` | Phaser view of the buoy model |
| `src/game/systems/laser.ts` | Bolt patterns per laser level, fire interval, muzzle |
| `src/game/entities/Bolts.ts` | Arcade-physics laser bolts |
| `src/game/config.ts` | `createGame(parent)`: Phaser config + bus → scene control |
| `src/game/phaser-scenes/{Boot,Preload,Sea}.ts` | Phaser scenes |
| `src/ui/*.tsx`, `src/ui/ui.css` | GameHost, TitleScreen, PauseMenu, Hud, Settings, TouchControls |
| `src/App.tsx`, `src/index.css`, `index.html` | Shell wiring |
| `e2e/smoke.spec.ts`, `playwright.config.ts` | Browser smoke tests |

---

### Task 1: Tooling, tuning and the frame clock

**Files:**
- Modify: `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `.gitignore`
- Create: `tsconfig.test.json`, `src/game/tuning.ts`, `src/game/clock.ts`
- Test: `src/game/tuning.test.ts`, `src/game/clock.test.ts`

**Interfaces:**
- Produces: `VIEW {width, height, seaY}`, `TIME {maxDtMs}`, `BUOY {...}`, `INPUT {jumpBuffer, diveBuffer}`, `LASER {...}`, `SWELL_DAY {amp, freq, speed}`, `HUD {updateHz}` from `src/game/tuning.ts`; `frameSeconds(deltaMs: number, speed?: number): number` from `src/game/clock.ts`.

- [ ] **Step 1: Install dependencies**

```bash
npm install phaser@^4.2.1
npm install -D vitest@^5 @playwright/test@^1.63
npx playwright install chromium
```

- [ ] **Step 2: Add scripts to `package.json`**

In `"scripts"`, add after `"preview"`:

```json
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test"
```

- [ ] **Step 3: Configure Vitest in `vite.config.ts`**

Replace the file with:

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
```

- [ ] **Step 4: Give tests and e2e their own tsconfig**

In `tsconfig.app.json`, add after `"include": ["src"]`:

```json
  "include": ["src"],
  "exclude": ["src/**/*.test.ts"]
```

Create `tsconfig.test.json`:

```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.test.tsbuildinfo",
    "target": "es2023",
    "lib": ["ES2023", "DOM"],
    "module": "esnext",
    "types": ["vite/client", "node"],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src/**/*.test.ts", "e2e", "playwright.config.ts"]
}
```

In `tsconfig.json`, add the reference:

```json
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" },
    { "path": "./tsconfig.test.json" }
  ]
```

Append to `.gitignore`:

```
# Playwright
test-results
playwright-report
```

- [ ] **Step 5: Write the failing tests**

`src/game/tuning.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { BUOY, HUD, INPUT, LASER, SWELL_DAY, TIME, VIEW } from './tuning';

describe('tuning sanity', () => {
  it('uses the 960x540 logical view with the sea inside it', () => {
    expect(VIEW.width).toBe(960);
    expect(VIEW.height).toBe(540);
    expect(VIEW.seaY).toBeGreaterThan(0);
    expect(VIEW.seaY).toBeLessThan(VIEW.height);
  });

  it('keeps the buoy lane on screen', () => {
    expect(BUOY.xMin).toBeGreaterThan(0);
    expect(BUOY.xMin).toBeLessThan(BUOY.xMax);
    expect(BUOY.xMax).toBeLessThan(VIEW.width);
  });

  it('has upward jumps and downward gravity', () => {
    expect(BUOY.jumpV).toBeLessThan(0);
    expect(BUOY.doubleJumpV).toBeLessThan(0);
    expect(BUOY.gravity).toBeGreaterThan(0);
  });

  it('lets a dive finish before the cooldown ends', () => {
    expect(BUOY.diveCd).toBeGreaterThan(BUOY.diveTime);
  });

  it('has positive rates, buffers and intervals', () => {
    for (const n of [
      BUOY.speed, BUOY.maxHp, BUOY.coyote, BUOY.diveDepth, BUOY.settle,
      INPUT.jumpBuffer, INPUT.diveBuffer,
      LASER.interval, LASER.rapidInterval, LASER.verticalSpeed, LASER.horizontalSpeed,
      SWELL_DAY.amp, SWELL_DAY.freq, SWELL_DAY.speed,
      HUD.updateHz, TIME.maxDtMs,
    ]) {
      expect(n).toBeGreaterThan(0);
    }
    expect(LASER.rapidInterval).toBeLessThan(LASER.interval);
  });

  it('caps HUD updates at 8 per second', () => {
    expect(HUD.updateHz).toBeLessThanOrEqual(8);
  });
});
```

`src/game/clock.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { frameSeconds } from './clock';
import { TIME } from './tuning';

describe('frameSeconds', () => {
  it('converts a normal frame to seconds', () => {
    expect(frameSeconds(16)).toBeCloseTo(0.016);
  });

  it('clamps a long frame (backgrounded tab) to the max delta', () => {
    expect(frameSeconds(5000)).toBeCloseTo(TIME.maxDtMs / 1000);
  });

  it('scales by the debug speed after clamping', () => {
    expect(frameSeconds(5000, 2)).toBeCloseTo((TIME.maxDtMs / 1000) * 2);
  });

  it('returns 0 for zero, negative or non-finite deltas', () => {
    expect(frameSeconds(0)).toBe(0);
    expect(frameSeconds(-10)).toBe(0);
    expect(frameSeconds(Number.NaN)).toBe(0);
    expect(frameSeconds(Number.POSITIVE_INFINITY)).toBe(0);
  });
});
```

- [ ] **Step 6: Run tests to verify they fail**

Run: `npx vitest run src/game/tuning.test.ts src/game/clock.test.ts`
Expected: FAIL, "Failed to resolve import './tuning'" / "./clock".

- [ ] **Step 7: Implement `src/game/tuning.ts`**

```ts
/* Every balance number in the game. Grouped by system; v2 values are the
   starting point (rescaled from the 880x520 v2 view), free to rebalance. */

export const VIEW = {
  width: 960,
  height: 540,
  /** mean waterline */
  seaY: 400,
} as const;

export const TIME = {
  /** longest frame a gameplay step may consume, so a resumed tab never tunnels */
  maxDtMs: 33,
} as const;

export const BUOY = {
  width: 86,
  height: 88,
  speed: 300,
  maxHp: 6,
  /** LIDAR head height above the waterline anchor */
  tipOffset: 72,
  hitR: 26,
  jumpV: -480,
  doubleJumpV: -430,
  airJumps: 1,
  gravity: 1150,
  coyote: 0.09,
  xMin: 60,
  xMax: 840,
  diveTime: 0.8,
  diveDepth: 46,
  diveCd: 2.4,
  /** touch steering: stop inside the deadzone, chase at gain * distance */
  pointerDeadzone: 6,
  pointerGain: 8,
  pointerMaxMul: 1.1,
  /** how hard the floating buoy snaps to the surface (per second) */
  settle: 14,
  tiltPerSlope: 0.8,
  airTilt: 0.0002,
} as const;

export const INPUT = {
  jumpBuffer: 0.12,
  diveBuffer: 0.15,
} as const;

export const LASER = {
  interval: 0.21,
  rapidInterval: 0.11,
  verticalSpeed: 560,
  horizontalSpeed: 620,
  maxLevel: 4,
  boltLength: 16,
  color: 0x9fe870,
} as const;

/** Day swell: multipliers on the base sum-of-sines (see world/water.ts) */
export const SWELL_DAY = {
  amp: 9,
  freq: 1,
  speed: 1,
} as const;

export const HUD = {
  updateHz: 8,
} as const;
```

- [ ] **Step 8: Implement `src/game/clock.ts`**

```ts
import { TIME } from './tuning';

/** Phaser's frame delta (ms) → gameplay seconds: clamped, then scaled by debug speed. */
export function frameSeconds(deltaMs: number, speed = 1): number {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return 0;
  return (Math.min(deltaMs, TIME.maxDtMs) / 1000) * speed;
}
```

- [ ] **Step 9: Run tests, typecheck and lint**

Run: `npx vitest run src/game/tuning.test.ts src/game/clock.test.ts`
Expected: PASS (10 tests).

Run: `npm run build && npm run lint`
Expected: both succeed (the v2 game still builds; no new lint errors).

- [ ] **Step 10: Commit**

```bash
git add package.json package-lock.json vite.config.ts tsconfig.json tsconfig.app.json tsconfig.test.json .gitignore src/game/tuning.ts src/game/clock.ts src/game/tuning.test.ts src/game/clock.test.ts
git commit -m "chore(v3): add Phaser 4, Vitest, Playwright; tuning and frame clock" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Typed event bus

**Files:**
- Create: `src/game/bus.ts`
- Test: `src/game/bus.test.ts`

**Interfaces:**
- Consumes: `Settings` type from `src/game/save.ts` (Task 3). To keep Task 2 independent, `bus.ts` declares the `Settings` import as `import type { Settings } from './save'`; create `src/game/save.ts` in this task with only the type (Task 3 fills in the rest):
  ```ts
  export interface Settings {
    muted: boolean;
    reduceMotion: boolean;
  }
  ```
- Produces:
  - `class Bus<E extends object>` with `on(event, handler): () => void` (returns unsubscribe), `off(event, handler)`, `emit(event, ...args)`, `listenerCount(event): number`, `clear()`.
  - `interface HudState { hp: number; maxHp: number; score: number; level: number; laser: number; diveCharge: number }` (`diveCharge` is 0..1, 1 = dive ready).
  - `interface BusEvents` (below) and the singleton `bus: Bus<BusEvents>`.

- [ ] **Step 1: Create the `Settings` type stub in `src/game/save.ts`**

```ts
export interface Settings {
  muted: boolean;
  reduceMotion: boolean;
}
```

- [ ] **Step 2: Write the failing test** `src/game/bus.test.ts`

```ts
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/game/bus.test.ts`
Expected: FAIL, "Failed to resolve import './bus'".

- [ ] **Step 4: Implement `src/game/bus.ts`**

```ts
import type { Settings } from './save';

/* React ⇄ Phaser bridge. Neither side reaches into the other's internals. */

type Args<T> = [T] extends [void] ? [] : [payload: T];
type Handler<T> = (...args: Args<T>) => void;

export class Bus<E extends object> {
  private handlers = new Map<keyof E, Set<unknown>>();

  on<K extends keyof E>(event: K, handler: Handler<E[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler);
    return () => this.off(event, handler);
  }

  off<K extends keyof E>(event: K, handler: Handler<E[K]>): void {
    this.handlers.get(event)?.delete(handler);
  }

  emit<K extends keyof E>(event: K, ...args: Args<E[K]>): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const h of [...set]) (h as Handler<E[K]>)(...args);
  }

  listenerCount(event: keyof E): number {
    return this.handlers.get(event)?.size ?? 0;
  }

  clear(): void {
    this.handlers.clear();
  }
}

export interface HudState {
  hp: number;
  maxHp: number;
  score: number;
  level: number;
  laser: number;
  /** 0..1, 1 = dive ready */
  diveCharge: number;
}

export interface BusEvents {
  /* Phaser → React */
  'boot:ready': void;
  'hud:update': HudState;
  'level:start': { level: number; name: string };
  /* React → Phaser */
  'game:start': { fromCheckpoint: boolean; level: number };
  'game:pause': void;
  'game:resume': void;
  'game:quit': void;
  'settings:change': Settings;
  'input:move': { pointerX: number | null };
  'input:hop': void;
  'input:dive': void;
}

export const bus = new Bus<BusEvents>();
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/game/bus.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 6: Commit**

```bash
git add src/game/bus.ts src/game/bus.test.ts src/game/save.ts
git commit -m "feat(v3): typed React-Phaser event bus" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Saves

**Files:**
- Modify: `src/game/save.ts` (replace the stub from Task 2)
- Test: `src/game/save.test.ts`

**Interfaces:**
- Produces: `interface Settings`, `interface SaveData { hi; checkpoint; checkpointScore; bestSurvey: Record<number, number>; settings: Settings }`, `SAVE_KEY = 'buoy-defender:v3'`, `defaultSave(): SaveData`, `parseSave(raw: string | null): SaveData`, `loadSave(storage?: Pick<Storage,'getItem'> | null): SaveData`, `writeSave(data: SaveData, storage?: Pick<Storage,'setItem'> | null): boolean`.

- [ ] **Step 1: Write the failing test** `src/game/save.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { SAVE_KEY, defaultSave, loadSave, parseSave, writeSave } from './save';

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    raw: m,
  };
}

const throwing = {
  getItem: (): string | null => {
    throw new Error('SecurityError');
  },
  setItem: (): void => {
    throw new Error('QuotaExceededError');
  },
};

describe('save', () => {
  it('uses the v3 key', () => {
    expect(SAVE_KEY).toBe('buoy-defender:v3');
  });

  it('defaults when nothing is stored', () => {
    expect(loadSave(memoryStorage())).toEqual(defaultSave());
  });

  it('round-trips a full save', () => {
    const s = memoryStorage();
    const data = {
      hi: 4200,
      checkpoint: 3,
      checkpointScore: 1800,
      bestSurvey: { 1: 3, 2: 1 },
      settings: { muted: true, reduceMotion: true },
    };
    expect(writeSave(data, s)).toBe(true);
    expect(loadSave(s)).toEqual(data);
  });

  it('ignores the v2 save key', () => {
    const s = memoryStorage();
    s.setItem('buoy-defender:v1', JSON.stringify({ hi: 999, checkpoint: 2, checkpointScore: 10 }));
    expect(loadSave(s)).toEqual(defaultSave());
  });

  it('defaults on garbage JSON and non-object JSON', () => {
    expect(parseSave('{not json')).toEqual(defaultSave());
    expect(parseSave('42')).toEqual(defaultSave());
    expect(parseSave('null')).toEqual(defaultSave());
    expect(parseSave('[1,2]')).toEqual(defaultSave());
  });

  it('repairs bad fields one by one and keeps the good ones', () => {
    const out = parseSave(
      JSON.stringify({
        hi: -5,
        checkpoint: 0,
        checkpointScore: 'lots',
        bestSurvey: { 1: 2, 2: 9, x: 1, 3: 1.5 },
        settings: { muted: 'yes', reduceMotion: true },
      }),
    );
    expect(out).toEqual({
      hi: 0,
      checkpoint: 1,
      checkpointScore: 0,
      bestSurvey: { 1: 2 },
      settings: { muted: false, reduceMotion: true },
    });
  });

  it('never throws when storage throws', () => {
    expect(loadSave(throwing)).toEqual(defaultSave());
    expect(writeSave(defaultSave(), throwing)).toBe(false);
  });

  it('handles missing storage (no window, as in Node)', () => {
    expect(loadSave()).toEqual(defaultSave());
    expect(writeSave(defaultSave())).toBe(false);
    expect(loadSave(null)).toEqual(defaultSave());
  });

  it('returns a fresh default object each time', () => {
    const a = defaultSave();
    a.settings.muted = true;
    expect(defaultSave().settings.muted).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/game/save.test.ts`
Expected: FAIL, "SAVE_KEY is not exported" / import errors.

- [ ] **Step 3: Implement `src/game/save.ts`** (replace the stub)

```ts
/* Versioned localStorage save. Unreadable data falls back to defaults,
   field by field. Never throws. */

export interface Settings {
  muted: boolean;
  reduceMotion: boolean;
}

export interface SaveData {
  hi: number;
  /** level to resume from */
  checkpoint: number;
  checkpointScore: number;
  /** best survey result (0..3 objectives) per level */
  bestSurvey: Record<number, number>;
  settings: Settings;
}

export const SAVE_KEY = 'buoy-defender:v3';

type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'setItem'>;

export function defaultSave(): SaveData {
  return {
    hi: 0,
    checkpoint: 1,
    checkpointScore: 0,
    bestSurvey: {},
    settings: { muted: false, reduceMotion: false },
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const wholeAtLeast = (v: unknown, min: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : fallback;

const bool = (v: unknown, fallback: boolean): boolean =>
  typeof v === 'boolean' ? v : fallback;

export function parseSave(raw: string | null): SaveData {
  const d = defaultSave();
  if (raw === null) return d;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return d;
  }
  if (!isRecord(v)) return d;

  const bestSurvey: Record<number, number> = {};
  if (isRecord(v.bestSurvey)) {
    for (const [k, n] of Object.entries(v.bestSurvey)) {
      const level = Number(k);
      if (
        Number.isInteger(level) && level >= 1 &&
        typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 3
      ) {
        bestSurvey[level] = n;
      }
    }
  }
  const s: Record<string, unknown> = isRecord(v.settings) ? v.settings : {};

  return {
    hi: wholeAtLeast(v.hi, 0, d.hi),
    checkpoint: wholeAtLeast(v.checkpoint, 1, d.checkpoint),
    checkpointScore: wholeAtLeast(v.checkpointScore, 0, d.checkpointScore),
    bestSurvey,
    settings: {
      muted: bool(s.muted, d.settings.muted),
      reduceMotion: bool(s.reduceMotion, d.settings.reduceMotion),
    },
  };
}

function browserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadSave(storage: Reader | null = browserStorage()): SaveData {
  if (!storage) return defaultSave();
  try {
    return parseSave(storage.getItem(SAVE_KEY));
  } catch {
    return defaultSave();
  }
}

/** @returns whether the save was persisted */
export function writeSave(data: SaveData, storage: Writer | null = browserStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/game/save.test.ts src/game/bus.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/save.ts src/game/save.test.ts
git commit -m "feat(v3): versioned, defensive localStorage save" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Debug flags

**Files:**
- Create: `src/game/debug.ts`
- Test: `src/game/debug.test.ts`

**Interfaces:**
- Produces: `PHASES`, `type PhaseName = 'day'|'dusk'|'night'|'storm'|'port'`, `interface DebugFlags { level: number | null; phase: PhaseName | null; god: boolean; speed: number }`, `NO_FLAGS`, `parseDebugFlags(search: string): DebugFlags`, `getDebugFlags(): DebugFlags` (dev only, otherwise `NO_FLAGS`), `wantsAutostart(f: DebugFlags): boolean`, `interface BuoySnapshot { x; y; airborne; depth }`, and the global `Window.__BUOY__?: { buoy?: () => BuoySnapshot; listenerCount?: (event: string) => number }`.

- [ ] **Step 1: Write the failing test** `src/game/debug.test.ts`

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/game/debug.test.ts`
Expected: FAIL, "Failed to resolve import './debug'".

- [ ] **Step 3: Implement `src/game/debug.ts`**

```ts
/* Dev-only URL flags: ?level=&phase=&god=&speed=
   Used by the Playwright smoke run and the trailer capture tooling. */

export const PHASES = ['day', 'dusk', 'night', 'storm', 'port'] as const;
export type PhaseName = (typeof PHASES)[number];

export interface DebugFlags {
  /** start directly at this level (1..99) */
  level: number | null;
  /** force a day-cycle phase (used from Phase 3 on) */
  phase: PhaseName | null;
  /** buoy cannot be hurt (used from Phase 2 on) */
  god: boolean;
  /** gameplay time multiplier, 0.1..4 */
  speed: number;
}

export const NO_FLAGS: DebugFlags = { level: null, phase: null, god: false, speed: 1 };

export function parseDebugFlags(search: string): DebugFlags {
  const q = new URLSearchParams(search);

  const lv = Number(q.get('level'));
  const level = q.get('level') && Number.isInteger(lv) && lv >= 1 && lv <= 99 ? lv : null;

  const ph = (q.get('phase') ?? '').toLowerCase();
  const phase = (PHASES as readonly string[]).includes(ph) ? (ph as PhaseName) : null;

  const g = q.get('god');
  const god = g === '1' || g === 'true';

  const sp = Number.parseFloat(q.get('speed') ?? '');
  const speed = Number.isFinite(sp) && sp > 0 ? Math.min(4, Math.max(0.1, sp)) : 1;

  return { level, phase, god, speed };
}

export function getDebugFlags(): DebugFlags {
  if (!import.meta.env.DEV || typeof window === 'undefined') return NO_FLAGS;
  return parseDebugFlags(window.location.search);
}

export const wantsAutostart = (f: DebugFlags): boolean => f.level !== null || f.phase !== null;

/* Dev-only test hook read by e2e/smoke.spec.ts */
export interface BuoySnapshot {
  x: number;
  y: number;
  airborne: boolean;
  depth: number;
}

declare global {
  interface Window {
    __BUOY__?: {
      buoy?: () => BuoySnapshot;
      listenerCount?: (event: string) => number;
    };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/game/debug.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/game/debug.ts src/game/debug.test.ts
git commit -m "feat(v3): dev-only debug URL flags" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Water and palettes

**Files:**
- Create: `src/game/world/water.ts`, `src/game/world/palettes.ts`
- Test: `src/game/world/water.test.ts`, `src/game/world/palettes.test.ts`

**Interfaces:**
- Consumes: `VIEW.seaY`, `SWELL_DAY` from tuning.
- Produces: `interface Swell { amp: number; freq: number; speed: number }`, `heightAt(x: number, t: number, swell: Swell, seaY?: number): number`, `slopeAt(x, t, swell, seaY?): number`; `interface Palette { name; skyTop; skyMid; horizon; horizonGlow; sunCore; seaTop; seaMid; seaDeep; farT; nearT; nearTAccent; blade; crest }` (all `#RRGGBB` strings except `name`), `PALETTES: readonly Palette[]`, `paletteForLevel(level: number): Palette`, `hexToInt(hex: string): number`.

- [ ] **Step 1: Write the failing tests**

`src/game/world/water.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { SWELL_DAY, VIEW } from '../tuning';
import { heightAt, slopeAt } from './water';

describe('water', () => {
  it('is flat at the sea line with zero amplitude', () => {
    const flat = { amp: 0, freq: 1, speed: 1 };
    expect(heightAt(123, 4.5, flat)).toBe(VIEW.seaY);
    expect(slopeAt(123, 4.5, flat)).toBe(0);
  });

  it('stays within 1.55x amplitude of the sea line', () => {
    for (let x = 0; x <= VIEW.width; x += 7) {
      for (let t = 0; t < 10; t += 0.37) {
        const y = heightAt(x, t, SWELL_DAY);
        expect(Math.abs(y - VIEW.seaY)).toBeLessThanOrEqual(SWELL_DAY.amp * 1.55 + 1e-9);
      }
    }
  });

  it('scales deviation linearly with amplitude', () => {
    const a = heightAt(300, 2, { amp: 5, freq: 1, speed: 1 }) - VIEW.seaY;
    const b = heightAt(300, 2, { amp: 10, freq: 1, speed: 1 }) - VIEW.seaY;
    expect(b).toBeCloseTo(a * 2);
  });

  it('moves over time', () => {
    expect(heightAt(300, 0, SWELL_DAY)).not.toBeCloseTo(heightAt(300, 1, SWELL_DAY));
  });

  it('honours a custom sea line', () => {
    expect(heightAt(0, 0, { amp: 0, freq: 1, speed: 1 }, 250)).toBe(250);
  });
});
```

`src/game/world/palettes.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PALETTES, hexToInt, paletteForLevel } from './palettes';

describe('palettes', () => {
  it('has the three v2 seas in order', () => {
    expect(PALETTES.map((p) => p.name)).toEqual(['NORTH SEA', 'BALTIC SEA', 'EAST CHINA SEA']);
  });

  it('cycles by level and guards bad levels', () => {
    expect(paletteForLevel(1).name).toBe('NORTH SEA');
    expect(paletteForLevel(3).name).toBe('EAST CHINA SEA');
    expect(paletteForLevel(4).name).toBe('NORTH SEA');
    expect(paletteForLevel(0).name).toBe('NORTH SEA');
    expect(paletteForLevel(Number.NaN).name).toBe('NORTH SEA');
  });

  it('uses only #RRGGBB colours', () => {
    for (const p of PALETTES) {
      for (const [k, v] of Object.entries(p)) {
        if (k !== 'name') expect(v).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it('converts hex to a Phaser colour int', () => {
    expect(hexToInt('#2E86D8')).toBe(0x2e86d8);
    expect(hexToInt('#000000')).toBe(0);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/game/world`
Expected: FAIL, unresolved imports.

- [ ] **Step 3: Implement `src/game/world/water.ts`**

```ts
import { VIEW } from '../tuning';

/** Swell shape. The Director (Phase 3) blends these per backscene. */
export interface Swell {
  amp: number;
  freq: number;
  speed: number;
}

/** Surface height at x: v2's two-sine swell, scaled by the swell params. */
export function heightAt(x: number, t: number, swell: Swell, seaY: number = VIEW.seaY): number {
  return (
    seaY +
    Math.sin(x * 0.011 * swell.freq + t * 1.3 * swell.speed) * swell.amp +
    Math.sin(x * 0.027 * swell.freq + t * 0.8 * swell.speed) * swell.amp * 0.55
  );
}

export function slopeAt(x: number, t: number, swell: Swell, seaY: number = VIEW.seaY): number {
  return (heightAt(x + 16, t, swell, seaY) - heightAt(x - 16, t, swell, seaY)) / 32;
}
```

- [ ] **Step 4: Implement `src/game/world/palettes.ts`**

```ts
/* Each level is a different corner of the offshore wind build-out (v2 palettes).
   The Director's lighting is applied on top from Phase 3. */

export interface Palette {
  name: string;
  skyTop: string;
  skyMid: string;
  horizon: string;
  horizonGlow: string;
  sunCore: string;
  seaTop: string;
  seaMid: string;
  seaDeep: string;
  farT: string;
  nearT: string;
  nearTAccent: string;
  blade: string;
  crest: string;
}

export const PALETTES: readonly Palette[] = [
  {
    name: 'NORTH SEA',
    skyTop: '#2E86D8',
    skyMid: '#63B8F0',
    horizon: '#BFE8FF',
    horizonGlow: '#FFF3D0',
    sunCore: '#FFFFFF',
    seaTop: '#2FA6D8',
    seaMid: '#1E7BB8',
    seaDeep: '#0C3C6E',
    farT: '#4A93C8',
    nearT: '#E9F4FF',
    nearTAccent: '#F2D22E',
    blade: '#FFFFFF',
    crest: '#E6FAFF',
  },
  {
    name: 'BALTIC SEA',
    skyTop: '#1FB6C4',
    skyMid: '#5FD9DA',
    horizon: '#C6F5EE',
    horizonGlow: '#FFFAD8',
    sunCore: '#FFFFFF',
    seaTop: '#20B39C',
    seaMid: '#13897E',
    seaDeep: '#0A4A50',
    farT: '#3FBDB2',
    nearT: '#EBFBF6',
    nearTAccent: '#FF8C42',
    blade: '#FFFFFF',
    crest: '#DCFFF8',
  },
  {
    name: 'EAST CHINA SEA',
    skyTop: '#7A3FC8',
    skyMid: '#C86AC0',
    horizon: '#FFB27A',
    horizonGlow: '#FFE08A',
    sunCore: '#FFF0C0',
    seaTop: '#B84E9E',
    seaMid: '#7E3A86',
    seaDeep: '#2E1A52',
    farT: '#9A5AB0',
    nearT: '#FFE4F0',
    nearTAccent: '#FFE066',
    blade: '#FFF0FA',
    crest: '#FFE0F5',
  },
];

export function paletteForLevel(level: number): Palette {
  const lv = Number.isInteger(level) && level >= 1 ? level : 1;
  return PALETTES[(lv - 1) % PALETTES.length];
}

export const hexToInt = (hex: string): number => Number.parseInt(hex.slice(1), 16);
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/game/world`
Expected: PASS (9 tests).

- [ ] **Step 6: Commit**

```bash
git add src/game/world
git commit -m "feat(v3): swell height function and level palettes" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Sprite slots, extraction and placeholders

**Files:**
- Create: `scripts/extract-v2-sprites.mjs`, `src/assets/sprites/{buoy,drone,tug,patrol,squatter,goliath}.png` (generated), `src/assets/sprites/SPRITES.md`, `src/game/assets/manifest.ts`, `src/game/assets/placeholders.ts`
- Test: `src/game/assets/manifest.test.ts`

**Interfaces:**
- Produces: `type SlotKey = 'buoy'|'drone'|'tug'|'patrol'|'squatter'|'goliath'`, `interface SpriteSlot { key: SlotKey; file: string; size: {w,h}; anchor: {x,y}; frames?: {w,h,count,fps}; purpose: string }`, `SLOTS: Record<SlotKey, SpriteSlot>`, `SLOT_KEYS: SlotKey[]`, `resolveSlotUrls(found: Record<string,string>): { urls: Partial<Record<SlotKey,string>>; missing: SlotKey[]; unknown: string[] }`; `type PlaceholderDraw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void`, `PLACEHOLDERS: Record<SlotKey, PlaceholderDraw>`.

- [ ] **Step 1: Write the extraction script** `scripts/extract-v2-sprites.mjs`

```js
// One-off: pulls the v2 base64 sprites out of BuoyDefender.tsx into PNG slot files.
// Safe to delete together with BuoyDefender.tsx in Phase 8.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SRC = 'src/components/BuoyDefender.tsx';
const OUT = 'src/assets/sprites';
// v2 constant prefix → v3 slot key. M3 (DREADNOUGHT) is retired and not extracted.
const MAP = { BUOY: 'buoy', VESSEL: 'patrol', TUG: 'tug', DRONE: 'drone', M1: 'squatter', M2: 'goliath' };

const text = readFileSync(SRC, 'utf8');
mkdirSync(OUT, { recursive: true });

let written = 0;
for (const [, name, b64] of text.matchAll(/const (\w+)_SRC =\s*'data:image\/png;base64,([^']+)'/g)) {
  const slot = MAP[name];
  if (!slot) continue;
  writeFileSync(`${OUT}/${slot}.png`, Buffer.from(b64, 'base64'));
  written += 1;
  console.log(`${name}_SRC -> ${OUT}/${slot}.png`);
}

const expected = Object.keys(MAP).length;
if (written !== expected) {
  console.error(`expected ${expected} sprites, wrote ${written}`);
  process.exit(1);
}
```

- [ ] **Step 2: Run it**

Run: `node scripts/extract-v2-sprites.mjs`
Expected output: six lines (`BUOY_SRC -> src/assets/sprites/buoy.png`, ... `M2_SRC -> src/assets/sprites/goliath.png`) and exit code 0. `ls src/assets/sprites` shows exactly `buoy.png drone.png goliath.png patrol.png squatter.png tug.png`.

- [ ] **Step 3: Write the failing test** `src/game/assets/manifest.test.ts`

```ts
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SLOTS, SLOT_KEYS, resolveSlotUrls } from './manifest';
import { PLACEHOLDERS } from './placeholders';

const SPRITE_DIR = fileURLToPath(new URL('../../assets/sprites/', import.meta.url));

describe('sprite slots', () => {
  it('names each file after its key', () => {
    for (const key of SLOT_KEYS) {
      expect(SLOTS[key].key).toBe(key);
      expect(SLOTS[key].file).toBe(`${key}.png`);
    }
  });

  it('has sane sizes and anchors', () => {
    for (const key of SLOT_KEYS) {
      const s = SLOTS[key];
      expect(s.size.w).toBeGreaterThan(0);
      expect(s.size.h).toBeGreaterThan(0);
      expect(s.anchor.x).toBeGreaterThanOrEqual(0);
      expect(s.anchor.x).toBeLessThanOrEqual(1);
      expect(s.anchor.y).toBeGreaterThanOrEqual(0);
      expect(s.anchor.y).toBeLessThanOrEqual(1);
    }
  });

  it('gives every slot a placeholder', () => {
    for (const key of SLOT_KEYS) expect(typeof PLACEHOLDERS[key]).toBe('function');
  });

  it('every file in src/assets/sprites belongs to a slot (catches misnamed drops)', () => {
    const files = readdirSync(SPRITE_DIR).filter((f) => f !== 'SPRITES.md');
    const known = new Set(SLOT_KEYS.map((k) => SLOTS[k].file));
    expect(files.filter((f) => !known.has(f))).toEqual([]);
  });
});

describe('resolveSlotUrls', () => {
  it('maps found files to slots by basename and lists missing slots', () => {
    const { urls, missing, unknown } = resolveSlotUrls({
      '../../assets/sprites/buoy.png': '/assets/buoy-abc.png',
      '../../assets/sprites/tug.png': '/assets/tug-def.png',
    });
    expect(urls).toEqual({ buoy: '/assets/buoy-abc.png', tug: '/assets/tug-def.png' });
    expect(missing).toEqual(SLOT_KEYS.filter((k) => k !== 'buoy' && k !== 'tug'));
    expect(unknown).toEqual([]);
  });

  it('reports files that match no slot, including case mistakes', () => {
    const { urls, unknown } = resolveSlotUrls({
      '/src/assets/sprites/Buoy.png': '/a.png',
      '/src/assets/sprites/bouy.png': '/b.png',
    });
    expect(urls).toEqual({});
    expect(unknown).toEqual(['Buoy.png', 'bouy.png']);
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx vitest run src/game/assets`
Expected: FAIL, unresolved `./manifest` and `./placeholders`.

- [ ] **Step 5: Implement `src/game/assets/manifest.ts`**

```ts
/* Sprite slots. Gameplay code refers to slot keys only. Preload loads
   src/assets/sprites/<key>.png when present, else draws the placeholder
   under the same key. Sizes are display sizes in logical px. */

export type SlotKey = 'buoy' | 'drone' | 'tug' | 'patrol' | 'squatter' | 'goliath';

export interface SpriteSlot {
  key: SlotKey;
  file: string;
  size: { w: number; h: number };
  /** origin; y is the waterline for floating things */
  anchor: { x: number; y: number };
  frames?: { w: number; h: number; count: number; fps: number };
  purpose: string;
}

export const SLOTS: Record<SlotKey, SpriteSlot> = {
  buoy: {
    key: 'buoy',
    file: 'buoy.png',
    size: { w: 86, h: 88 },
    anchor: { x: 0.5, y: 0.84 },
    purpose: 'Hero: the yellow LIDAR buoy',
  },
  drone: {
    key: 'drone',
    file: 'drone.png',
    size: { w: 64, h: 38 },
    anchor: { x: 0.5, y: 0.5 },
    purpose: 'Air enemies: scout, darter, gunner, bomber',
  },
  tug: {
    key: 'tug',
    file: 'tug.png',
    size: { w: 64, h: 65 },
    anchor: { x: 0.5, y: 0.72 },
    purpose: 'Surface enemy: rogue work tug',
  },
  patrol: {
    key: 'patrol',
    file: 'patrol.png',
    size: { w: 128, h: 52 },
    anchor: { x: 0.5, y: 0.69 },
    purpose: 'Surface enemy: patrol vessel',
  },
  squatter: {
    key: 'squatter',
    file: 'squatter.png',
    size: { w: 120, h: 212 },
    anchor: { x: 0.5, y: 0.92 },
    purpose: 'Boss L1: THE SQUATTER',
  },
  goliath: {
    key: 'goliath',
    file: 'goliath.png',
    size: { w: 96, h: 86 },
    anchor: { x: 0.5, y: 0.81 },
    purpose: 'Boss L2: GOLIATH-056',
  },
};

export const SLOT_KEYS = Object.keys(SLOTS) as SlotKey[];

/** Match `import.meta.glob` results (path → url) to slots by exact file name. */
export function resolveSlotUrls(found: Record<string, string>): {
  urls: Partial<Record<SlotKey, string>>;
  missing: SlotKey[];
  unknown: string[];
} {
  const byFile = new Map<string, string>();
  for (const [path, url] of Object.entries(found)) {
    byFile.set(path.slice(path.lastIndexOf('/') + 1), url);
  }
  const urls: Partial<Record<SlotKey, string>> = {};
  const missing: SlotKey[] = [];
  for (const key of SLOT_KEYS) {
    const url = byFile.get(SLOTS[key].file);
    if (url) urls[key] = url;
    else missing.push(key);
  }
  const known = new Set(SLOT_KEYS.map((k) => SLOTS[k].file));
  const unknown = [...byFile.keys()].filter((f) => !known.has(f));
  return { urls, missing, unknown };
}
```

- [ ] **Step 6: Implement `src/game/assets/placeholders.ts`**

```ts
import type { SlotKey } from './manifest';

/* Code-drawn fallbacks, one per slot. Deliberately plain: readable silhouettes
   in the right size and colour family, never mistaken for final art. */

export type PlaceholderDraw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

const INK = '#1B2733';

function hull(ctx: CanvasRenderingContext2D, w: number, h: number, waterY: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.04, waterY - h * 0.22);
  ctx.lineTo(w * 0.96, waterY - h * 0.22);
  ctx.lineTo(w * 0.84, waterY + h * 0.06);
  ctx.lineTo(w * 0.14, waterY + h * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function tower(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
}

export const PLACEHOLDERS: Record<SlotKey, PlaceholderDraw> = {
  buoy: (ctx, w, h) => {
    const water = h * 0.84;
    ctx.fillStyle = '#F2D22E';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w / 2, water - h * 0.04, w * 0.44, h * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    tower(ctx, w * 0.38, h * 0.3, w * 0.24, water - h * 0.34, '#F2D22E');
    tower(ctx, w * 0.47, h * 0.1, w * 0.06, h * 0.2, '#3A4654');
    ctx.fillStyle = '#9FE870';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.09, w * 0.07, 0, Math.PI * 2);
    ctx.fill();
  },
  drone: (ctx, w, h) => {
    ctx.fillStyle = '#C9D2DC';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.55, w * 0.28, h * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3A4654';
    ctx.fillRect(w * 0.06, h * 0.2, w * 0.88, h * 0.08);
    ctx.fillStyle = '#E8423F';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.55, h * 0.08, 0, Math.PI * 2);
    ctx.fill();
  },
  tug: (ctx, w, h) => {
    const water = h * 0.72;
    hull(ctx, w, h, water, '#E0773A');
    tower(ctx, w * 0.36, h * 0.18, w * 0.3, water - h * 0.4, '#F4F1EA');
  },
  patrol: (ctx, w, h) => {
    const water = h * 0.69;
    hull(ctx, w, h, water, '#5E6E80');
    tower(ctx, w * 0.42, h * 0.1, w * 0.22, water - h * 0.32, '#D8DEE5');
  },
  squatter: (ctx, w, h) => {
    const water = h * 0.92;
    hull(ctx, w, h * 0.3, water, '#B23A48');
    tower(ctx, w * 0.36, h * 0.12, w * 0.28, water - h * 0.18, '#E4B23A');
    ctx.fillStyle = '#E8423F';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.1, w * 0.1, 0, Math.PI * 2);
    ctx.fill();
  },
  goliath: (ctx, w, h) => {
    const water = h * 0.81;
    hull(ctx, w, h, water, '#3E4A8C');
    tower(ctx, w * 0.3, h * 0.12, w * 0.4, water - h * 0.32, '#8C96C8');
  },
};
```

- [ ] **Step 7: Write `src/assets/sprites/SPRITES.md`**

```markdown
# Sprite slots

Drop a PNG named exactly `<slot>.png` (lowercase) into this folder to replace a slot's placeholder. No code change is needed; restart `npm run dev` if the file is new. Any other file name fails `npm test` ("every file in src/assets/sprites belongs to a slot") and is listed as unmatched in the dev console.

Size is the on-screen display size in logical pixels (the game is 960×540). Supply art at that size or 2× it, with the same aspect ratio. Anchor is the origin as a fraction of width/height; for floating things the anchor's y is the waterline.

| Slot | Purpose | Size (w×h) | Anchor (x, y) | Frames | Real art |
|---|---|---|---|---|---|
| `buoy` | Hero: the yellow LIDAR buoy | 86×88 | 0.5, 0.84 | — | yes (v2) |
| `drone` | Air enemies: scout, darter, gunner, bomber | 64×38 | 0.5, 0.5 | — | yes (v2) |
| `tug` | Surface enemy: rogue work tug | 64×65 | 0.5, 0.72 | — | yes (v2) |
| `patrol` | Surface enemy: patrol vessel | 128×52 | 0.5, 0.69 | — | yes (v2) |
| `squatter` | Boss L1: THE SQUATTER | 120×212 | 0.5, 0.92 | — | yes (v2) |
| `goliath` | Boss L2: GOLIATH-056 | 96×86 | 0.5, 0.81 | — | yes (v2) |

Later phases add slots (mines, pickups, Boss 3, effects). Keep this table in sync with `src/game/assets/manifest.ts`.
```

- [ ] **Step 8: Run tests to verify they pass**

Run: `npx vitest run src/game/assets`
Expected: PASS (6 tests).

- [ ] **Step 9: Commit**

```bash
git add scripts/extract-v2-sprites.mjs src/assets/sprites src/game/assets
git commit -m "feat(v3): sprite slots, extracted v2 art and code-drawn placeholders" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Input buffering and the buoy model

**Files:**
- Create: `src/game/input.ts`, `src/game/entities/buoyModel.ts`
- Test: `src/game/input.test.ts`, `src/game/entities/buoyModel.test.ts`

**Interfaces:**
- Consumes: `BUOY`, `INPUT`, `VIEW` from tuning; `frameSeconds` from clock (test only).
- Produces:
  - `buoyModel.ts`: `interface BuoyState { x; y; vx; vy; airborne: boolean; coyote; airJumps; dive; diveCd; depth }`, `interface BuoyIntent { axis: number; pointerX: number | null; jump: boolean; dive: boolean }`, `type BuoyEvent = 'hop'|'doubleJump'|'dive'|'surface'|'land'`, `interface BuoyStep { events: BuoyEvent[]; usedJump: boolean; usedDive: boolean }`, `createBuoy(x?: number, y?: number): BuoyState`, `stepBuoy(s: BuoyState, intent: BuoyIntent, dt: number, surfaceAt: (x: number) => number): BuoyStep` (mutates `s`; the drawn y is `s.y + s.depth`).
  - `input.ts`: `interface InputState { left; right; pointerX: number | null; jumpBuf; diveBuf }`, `createInput()`, `pressJump(s)`, `pressDive(s)`, `tickInput(s, dt)`, `clearBuffers(s)`, `toIntent(s): BuoyIntent`, `clientToLogicalX(clientX: number, rect: { left: number; width: number }): number`.
- Frame order the Sea scene must follow (Task 9): `intent = toIntent(input)` → `step = stepBuoy(...)` → zero `jumpBuf`/`diveBuf` if `usedJump`/`usedDive` → `tickInput(input, dt)`. Ticking after the step guarantees a press is seen on at least one frame.

- [ ] **Step 1: Write the failing input test** `src/game/input.test.ts`

```ts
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
```

- [ ] **Step 2: Write the failing buoy test** `src/game/entities/buoyModel.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { frameSeconds } from '../clock';
import { BUOY } from '../tuning';
import { createBuoy, stepBuoy, type BuoyEvent, type BuoyIntent, type BuoyState } from './buoyModel';

const SEA = 400;
const flat = () => SEA;
const DT = 1 / 60;
const idle: BuoyIntent = { axis: 0, pointerX: null, jump: false, dive: false };

/** Step `seconds` of idle frames, collecting events. */
function run(s: BuoyState, seconds: number, intent: BuoyIntent = idle): BuoyEvent[] {
  const events: BuoyEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) events.push(...stepBuoy(s, intent, DT, flat).events);
  return events;
}

describe('buoy: sailing', () => {
  it('sails at full speed with the keys', () => {
    const s = createBuoy(200, SEA);
    run(s, 0.1, { ...idle, axis: 1 });
    expect(s.x).toBeCloseTo(200 + BUOY.speed * 0.1, 0);
  });

  it('stays inside the lane', () => {
    const r = createBuoy(BUOY.xMax - 5, SEA);
    run(r, 1, { ...idle, axis: 1 });
    expect(r.x).toBe(BUOY.xMax);
    const l = createBuoy(BUOY.xMin + 5, SEA);
    run(l, 1, { ...idle, axis: -1 });
    expect(l.x).toBe(BUOY.xMin);
  });

  it('chases a touch pointer and stops inside the deadzone', () => {
    const s = createBuoy(200, SEA);
    run(s, 2, { ...idle, pointerX: 500 });
    expect(Math.abs(s.x - 500)).toBeLessThan(BUOY.pointerDeadzone);
    expect(s.vx).toBe(0);
  });

  it('rides the swell when floating', () => {
    const s = createBuoy(200, SEA);
    for (let i = 0; i < 60; i++) stepBuoy(s, idle, DT, () => SEA + 10);
    expect(s.y).toBeCloseTo(SEA + 10, 0);
  });
});

describe('buoy: hop and air jump', () => {
  it('hops from the surface, peaks, and lands with the air jump refilled', () => {
    const s = createBuoy(200, SEA);
    const first = stepBuoy(s, { ...idle, jump: true }, DT, flat);
    expect(first).toMatchObject({ usedJump: true, events: ['hop'] });
    expect(s.airborne).toBe(true);

    let peak = s.y;
    const events: BuoyEvent[] = [];
    for (let i = 0; i < 120 && s.airborne; i++) {
      events.push(...stepBuoy(s, idle, DT, flat).events);
      peak = Math.min(peak, s.y);
    }
    expect(SEA - peak).toBeGreaterThan(90);
    expect(events).toContain('land');
    expect(s.y).toBe(SEA);
    expect(s.airJumps).toBe(BUOY.airJumps);
  });

  it('allows exactly one air jump', () => {
    const s = createBuoy(200, SEA);
    stepBuoy(s, { ...idle, jump: true }, DT, flat);
    run(s, 0.1);
    const second = stepBuoy(s, { ...idle, jump: true }, DT, flat);
    expect(second).toMatchObject({ usedJump: true, events: ['doubleJump'] });
    expect(s.vy).toBeCloseTo(BUOY.doubleJumpV + BUOY.gravity * DT);
    const third = stepBuoy(s, { ...idle, jump: true }, DT, flat);
    expect(third.usedJump).toBe(false);
    expect(third.events).not.toContain('doubleJump');
  });

  it('never tunnels through the water on a clamped long frame', () => {
    const s = createBuoy(200, SEA);
    s.airborne = true;
    s.y = SEA - 5;
    s.vy = 3000;
    const step = stepBuoy(s, idle, frameSeconds(5000), flat);
    expect(step.events).toContain('land');
    expect(s.y).toBe(SEA);
    expect(s.airborne).toBe(false);
  });
});

describe('buoy: dive', () => {
  it('dives, reaches full depth mid-dive, and surfaces', () => {
    const s = createBuoy(200, SEA);
    const step = stepBuoy(s, { ...idle, dive: true }, DT, flat);
    expect(step).toMatchObject({ usedDive: true });
    expect(step.events).toContain('dive');
    run(s, BUOY.diveTime / 2 - DT);
    expect(s.depth).toBeGreaterThan(BUOY.diveDepth - 2);
    const events = run(s, BUOY.diveTime / 2 + DT);
    expect(events).toContain('surface');
    expect(s.depth).toBe(0);
  });

  it('cannot hop while diving (the press stays unused)', () => {
    const s = createBuoy(200, SEA);
    stepBuoy(s, { ...idle, dive: true }, DT, flat);
    const step = stepBuoy(s, { ...idle, jump: true }, DT, flat);
    expect(step.usedJump).toBe(false);
    expect(s.airborne).toBe(false);
  });

  it('cannot dive while airborne', () => {
    const s = createBuoy(200, SEA);
    stepBuoy(s, { ...idle, jump: true }, DT, flat);
    const step = stepBuoy(s, { ...idle, dive: true }, DT, flat);
    expect(step.usedDive).toBe(false);
  });

  it('respects the dive cooldown', () => {
    const s = createBuoy(200, SEA);
    stepBuoy(s, { ...idle, dive: true }, DT, flat);
    run(s, BUOY.diveTime + 0.1);
    expect(stepBuoy(s, { ...idle, dive: true }, DT, flat).usedDive).toBe(false);
    run(s, BUOY.diveCd);
    expect(stepBuoy(s, { ...idle, dive: true }, DT, flat).usedDive).toBe(true);
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/game/input.test.ts src/game/entities`
Expected: FAIL, unresolved `./input` and `./buoyModel`.

- [ ] **Step 4: Implement `src/game/entities/buoyModel.ts`**

```ts
import { BUOY, VIEW } from '../tuning';

/* Pure buoy motion: sail, ride the swell, hop + one air jump, dive.
   Mutates the state in place (called every frame). Drawn y = y + depth. */

export interface BuoyState {
  x: number;
  /** waterline anchor y (not including dive depth) */
  y: number;
  vx: number;
  vy: number;
  airborne: boolean;
  coyote: number;
  airJumps: number;
  /** seconds of dive remaining */
  dive: number;
  diveCd: number;
  depth: number;
}

export interface BuoyIntent {
  /** -1 left, 0 none, 1 right */
  axis: number;
  /** touch steering target in logical px; overrides axis */
  pointerX: number | null;
  jump: boolean;
  dive: boolean;
}

export type BuoyEvent = 'hop' | 'doubleJump' | 'dive' | 'surface' | 'land';

export interface BuoyStep {
  events: BuoyEvent[];
  usedJump: boolean;
  usedDive: boolean;
}

export function createBuoy(x = 200, y: number = VIEW.seaY): BuoyState {
  return {
    x, y, vx: 0, vy: 0,
    airborne: false, coyote: 0, airJumps: BUOY.airJumps,
    dive: 0, diveCd: 0, depth: 0,
  };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function stepBuoy(
  s: BuoyState,
  intent: BuoyIntent,
  dt: number,
  surfaceAt: (x: number) => number,
): BuoyStep {
  const events: BuoyEvent[] = [];
  let usedJump = false;
  let usedDive = false;

  /* sail */
  if (intent.pointerX !== null) {
    const tx = intent.pointerX - s.x;
    s.vx = Math.abs(tx) < BUOY.pointerDeadzone
      ? 0
      : Math.sign(tx) * Math.min(Math.abs(tx) * BUOY.pointerGain, BUOY.speed * BUOY.pointerMaxMul);
  } else {
    s.vx = Math.sign(intent.axis) * BUOY.speed;
  }
  s.x = clamp(s.x + s.vx * dt, BUOY.xMin, BUOY.xMax);

  /* hop (with coyote time), then one air jump */
  s.coyote = s.airborne ? Math.max(0, s.coyote - dt) : BUOY.coyote;
  if (intent.jump && s.dive <= 0 && (!s.airborne || s.coyote > 0)) {
    s.airborne = true;
    s.vy = BUOY.jumpV;
    s.coyote = 0;
    usedJump = true;
    events.push('hop');
  } else if (intent.jump && s.airborne && s.airJumps > 0) {
    s.airJumps -= 1;
    s.vy = BUOY.doubleJumpV;
    usedJump = true;
    events.push('doubleJump');
  }

  /* dive: slip under the surface for a beat */
  s.diveCd = Math.max(0, s.diveCd - dt);
  if (intent.dive && !s.airborne && s.dive <= 0 && s.diveCd <= 0) {
    s.dive = BUOY.diveTime;
    s.diveCd = BUOY.diveCd;
    usedDive = true;
    events.push('dive');
  }
  if (s.dive > 0) {
    s.dive = Math.max(0, s.dive - dt);
    const q = 1 - s.dive / BUOY.diveTime;
    s.depth = Math.sin(q * Math.PI) * BUOY.diveDepth;
    if (s.dive === 0) {
      s.depth = 0;
      events.push('surface');
    }
  }

  /* fall and land, or float on the swell */
  const surf = surfaceAt(s.x);
  if (s.airborne) {
    s.vy += BUOY.gravity * dt;
    s.y += s.vy * dt;
    if (s.vy > 0 && s.y >= surf) {
      s.y = surf;
      s.vy = 0;
      s.airborne = false;
      s.airJumps = BUOY.airJumps;
      events.push('land');
    }
  } else {
    s.y += (surf - s.y) * Math.min(1, dt * BUOY.settle);
  }

  return { events, usedJump, usedDive };
}
```

- [ ] **Step 5: Implement `src/game/input.ts`**

```ts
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
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npx vitest run src/game/input.test.ts src/game/entities`
Expected: PASS (16 tests).

- [ ] **Step 7: Commit**

```bash
git add src/game/input.ts src/game/input.test.ts src/game/entities
git commit -m "feat(v3): pure buoy motion model and buffered input" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Laser patterns

**Files:**
- Create: `src/game/systems/laser.ts`
- Test: `src/game/systems/laser.test.ts`

**Interfaces:**
- Consumes: `LASER`, `BUOY.tipOffset` from tuning.
- Produces: `type LaserMode = 'vertical' | 'horizontal'`, `interface BoltSpec { ox; oy; vx; vy; dmg; w }`, `boltPattern(level: number, mode: LaserMode): BoltSpec[]`, `fireInterval(rapid: boolean): number`, `muzzle(mode: LaserMode, x: number, y: number): { x: number; y: number }`.

- [ ] **Step 1: Write the failing test** `src/game/systems/laser.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { BUOY, LASER } from '../tuning';
import { boltPattern, fireInterval, muzzle } from './laser';

const dmg = (level: number) => boltPattern(level, 'vertical').reduce((n, b) => n + b.dmg, 0);

describe('laser', () => {
  it('fires 1, 2, 3, 5 bolts at levels 1-4', () => {
    expect([1, 2, 3, 4].map((l) => boltPattern(l, 'vertical').length)).toEqual([1, 2, 3, 5]);
    expect([1, 2, 3, 4].map((l) => boltPattern(l, 'horizontal').length)).toEqual([1, 2, 3, 5]);
  });

  it('grows total damage with level', () => {
    expect([1, 2, 3, 4].map(dmg)).toEqual([1, 2, 4, 6]);
  });

  it('fires skyward in open water and broadside in duels', () => {
    for (const b of boltPattern(4, 'vertical')) expect(b.vy).toBe(-LASER.verticalSpeed);
    for (const b of boltPattern(4, 'horizontal')) expect(b.vx).toBe(LASER.horizontalSpeed);
  });

  it('clamps out-of-range and junk levels', () => {
    expect(boltPattern(0, 'vertical')).toEqual(boltPattern(1, 'vertical'));
    expect(boltPattern(Number.NaN, 'vertical')).toEqual(boltPattern(1, 'vertical'));
    expect(boltPattern(9, 'vertical')).toEqual(boltPattern(4, 'vertical'));
  });

  it('fires faster with rapid fire', () => {
    expect(fireInterval(false)).toBe(LASER.interval);
    expect(fireInterval(true)).toBe(LASER.rapidInterval);
  });

  it('places the muzzle at the LIDAR head', () => {
    expect(muzzle('vertical', 200, 400)).toEqual({ x: 200, y: 400 - BUOY.tipOffset });
    expect(muzzle('horizontal', 200, 400)).toEqual({ x: 210, y: 344 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/game/systems`
Expected: FAIL, unresolved `./laser`.

- [ ] **Step 3: Implement `src/game/systems/laser.ts`**

```ts
import { BUOY, LASER } from '../tuning';

/* Auto-firing LIDAR. Open water: vertical survey beam, skyward.
   Boss duel (Phase 2+): the head swings 90° and scans broadside. */

export type LaserMode = 'vertical' | 'horizontal';

export interface BoltSpec {
  /** offset from the muzzle */
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  dmg: number;
  /** beam thickness */
  w: number;
}

export function boltPattern(level: number, mode: LaserMode): BoltSpec[] {
  const lv = Math.min(LASER.maxLevel, Math.max(1, Math.floor(level) || 1));
  const out: BoltSpec[] = [];
  if (mode === 'vertical') {
    const vy = -LASER.verticalSpeed;
    const mk = (ox: number, vx: number, dmg: number, w: number) => out.push({ ox, oy: 0, vx, vy, dmg, w });
    if (lv === 1) mk(0, 0, 1, 4);
    if (lv >= 2) { mk(-12, 0, 1, 3.5); mk(12, 0, 1, 3.5); }
    if (lv >= 3) mk(0, 0, 2, 5);
    if (lv >= 4) { mk(-18, -110, 1, 3); mk(18, 110, 1, 3); }
  } else {
    const vx = LASER.horizontalSpeed;
    const mk = (oy: number, vy: number, dmg: number, w: number) => out.push({ ox: 0, oy, vx, vy, dmg, w });
    if (lv === 1) mk(0, 0, 1, 4);
    if (lv >= 2) { mk(-9, 0, 1, 3.5); mk(9, 0, 1, 3.5); }
    if (lv >= 3) mk(0, 0, 2, 5);
    if (lv >= 4) { mk(-16, -80, 1, 3); mk(16, 80, 1, 3); }
  }
  return out;
}

export const fireInterval = (rapid: boolean): number => (rapid ? LASER.rapidInterval : LASER.interval);

export function muzzle(mode: LaserMode, x: number, y: number): { x: number; y: number } {
  return mode === 'vertical' ? { x, y: y - BUOY.tipOffset } : { x: x + 10, y: y - 56 };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/game/systems`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/game/systems
git commit -m "feat(v3): LIDAR laser bolt patterns" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Phaser game: config, Boot, Preload, Sea

**Files:**
- Create: `src/game/config.ts`, `src/game/phaser-scenes/Boot.ts`, `src/game/phaser-scenes/Preload.ts`, `src/game/phaser-scenes/Sea.ts`, `src/game/world/sky.ts`, `src/game/entities/Buoy.ts`, `src/game/entities/Bolts.ts`, `src/ui/GameHost.tsx`
- Modify: `src/App.tsx`, `src/index.css`, `index.html`

**Interfaces:**
- Consumes: everything from Tasks 1 to 8.
- Produces:
  - `createGame(parent: HTMLElement): () => void` (returns a teardown that removes its bus listeners and destroys the game).
  - `interface SeaData { level: number; flags: DebugFlags }` (Sea scene init data).
  - `<GameHost onReady={() => void} />`: mounts Phaser exactly once (lazy-imports `config.ts`), renders `<div id="game">`.
  - Bus behaviour: `game:start` → (re)start Sea; `game:pause`/`game:resume` → pause/resume Sea; `game:quit` → stop Sea. Sea emits `level:start` on create and `hud:update` at ≤ 8 Hz; Preload emits `boot:ready`.
  - Dev hook: `window.__BUOY__.buoy()` while Sea runs; `window.__BUOY__.listenerCount(event)`.

This task is glue over tested logic, so its gate is build + lint + a manual check; Task 11 adds the automated browser tests.

- [ ] **Step 1: `src/game/world/sky.ts`**

```ts
import type Phaser from 'phaser';
import { VIEW } from '../tuning';
import { hexToInt, type Palette } from './palettes';

/** Day sky gradient (cached per palette) and sun. The Director takes over in Phase 3. */
export function drawSky(scene: Phaser.Scene, p: Palette): void {
  const key = `sky:${p.name}`;
  const h = VIEW.seaY + 24;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, VIEW.width, h);
    if (tex) {
      const ctx = tex.context;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, p.skyTop);
      g.addColorStop(0.55, p.skyMid);
      g.addColorStop(0.9, p.horizon);
      g.addColorStop(1, p.horizonGlow);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, h);
      tex.refresh();
    }
  }
  scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(0);
  scene.add.circle(780, 110, 60, hexToInt(p.sunCore), 0.22).setDepth(1);
  scene.add.circle(780, 110, 30, hexToInt(p.sunCore), 1).setDepth(1);
}
```

- [ ] **Step 2: `src/game/entities/Buoy.ts`**

```ts
import type Phaser from 'phaser';
import { SLOTS } from '../assets/manifest';
import { BUOY } from '../tuning';
import { createBuoy, stepBuoy, type BuoyIntent, type BuoyState, type BuoyStep } from './buoyModel';

/** Phaser view over the pure buoy model. */
export class Buoy {
  readonly state: BuoyState;
  readonly sprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.state = createBuoy(x, y);
    const slot = SLOTS.buoy;
    this.sprite = scene.add
      .image(x, y, slot.key)
      .setOrigin(slot.anchor.x, slot.anchor.y)
      .setDisplaySize(slot.size.w, slot.size.h)
      .setDepth(10);
  }

  update(
    intent: BuoyIntent,
    dt: number,
    surfaceAt: (x: number) => number,
    slopeAt: (x: number) => number,
  ): BuoyStep {
    const step = stepBuoy(this.state, intent, dt, surfaceAt);
    const s = this.state;
    this.sprite.setPosition(s.x, s.y + s.depth);
    this.sprite.rotation = s.airborne ? s.vy * BUOY.airTilt : slopeAt(s.x) * BUOY.tiltPerSlope;
    return step;
  }
}
```

- [ ] **Step 3: `src/game/entities/Bolts.ts`**

```ts
import type Phaser from 'phaser';
import type { BoltSpec, LaserMode } from '../systems/laser';
import { LASER, VIEW } from '../tuning';

/** Laser bolts as Arcade bodies (overlaps arrive with combat in Phase 2). */
export class Bolts {
  private readonly scene: Phaser.Scene;
  readonly group: Phaser.Physics.Arcade.Group;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.group = scene.physics.add.group({ allowGravity: false });
  }

  fire(x: number, y: number, specs: BoltSpec[], mode: LaserMode): void {
    for (const b of specs) {
      const vertical = mode === 'vertical';
      const rect = this.scene.add
        .rectangle(x + b.ox, y + b.oy, vertical ? b.w : LASER.boltLength, vertical ? LASER.boltLength : b.w, LASER.color)
        .setDepth(5);
      rect.rotation = vertical ? Math.atan2(b.vx, -b.vy) : Math.atan2(b.vy, b.vx);
      rect.setData('dmg', b.dmg);
      this.group.add(rect);
      (rect.body as Phaser.Physics.Arcade.Body).setVelocity(b.vx, b.vy);
    }
  }

  /** Drop bolts that left the screen. */
  update(): void {
    for (const child of [...this.group.getChildren()]) {
      const r = child as Phaser.GameObjects.Rectangle;
      if (r.y < -30 || r.y > VIEW.height + 20 || r.x < -20 || r.x > VIEW.width + 30) r.destroy();
    }
  }
}
```

- [ ] **Step 4: `src/game/phaser-scenes/Boot.ts`**

```ts
import Phaser from 'phaser';

export class Boot extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.scene.start('Preload');
  }
}
```

- [ ] **Step 5: `src/game/phaser-scenes/Preload.ts`**

```ts
import Phaser from 'phaser';
import { SLOTS, SLOT_KEYS, resolveSlotUrls, type SlotKey } from '../assets/manifest';
import { PLACEHOLDERS } from '../assets/placeholders';
import { bus } from '../bus';

/* Every PNG that exists in src/assets/sprites, as path → url. New files are
   picked up by the dev server; no code change needed. */
const FOUND = import.meta.glob<string>('../../assets/sprites/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

function makePlaceholder(scene: Phaser.Scene, key: SlotKey): void {
  const { w, h } = SLOTS[key].size;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  PLACEHOLDERS[key](tex.context, w, h);
  tex.refresh();
}

export class Preload extends Phaser.Scene {
  private failed: SlotKey[] = [];

  constructor() {
    super('Preload');
  }

  preload(): void {
    const { urls } = resolveSlotUrls(FOUND);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      if ((SLOT_KEYS as string[]).includes(file.key)) this.failed.push(file.key as SlotKey);
    });
    for (const key of SLOT_KEYS) {
      const url = urls[key];
      if (url) this.load.image(key, url);
    }
  }

  create(): void {
    for (const key of SLOT_KEYS) {
      if (!this.textures.exists(key)) makePlaceholder(this, key);
    }
    const { missing, unknown } = resolveSlotUrls(FOUND);
    const placeholders = [...missing, ...this.failed];
    if (import.meta.env.DEV && (placeholders.length > 0 || unknown.length > 0)) {
      console.warn(
        `[sprites] placeholders in use: ${placeholders.join(', ') || 'none'}; ` +
          `files matching no slot: ${unknown.join(', ') || 'none'} (see src/assets/sprites/SPRITES.md)`,
      );
    }
    bus.emit('boot:ready');
  }
}
```

- [ ] **Step 6: `src/game/phaser-scenes/Sea.ts`**

```ts
import Phaser from 'phaser';
import { bus } from '../bus';
import { frameSeconds } from '../clock';
import type { DebugFlags } from '../debug';
import { Bolts } from '../entities/Bolts';
import { Buoy } from '../entities/Buoy';
import { clearBuffers, createInput, pressDive, pressJump, tickInput, toIntent } from '../input';
import { boltPattern, fireInterval, muzzle } from '../systems/laser';
import { BUOY, HUD, SWELL_DAY, VIEW } from '../tuning';
import { hexToInt, paletteForLevel, type Palette } from '../world/palettes';
import { drawSky } from '../world/sky';
import { heightAt, slopeAt } from '../world/water';

export interface SeaData {
  level: number;
  flags: DebugFlags;
}

/** Main play Phaser scene. Phase 1: sky, swell, and the buoy with its laser. */
export class Sea extends Phaser.Scene {
  private controls = createInput();
  private buoy!: Buoy;
  private bolts!: Bolts;
  private water!: Phaser.GameObjects.Graphics;
  private palette!: Palette;
  private level = 1;
  private speed = 1;
  private t = 0;
  private fireCd = 0;
  private laser = 1;
  private hudMs = 0;
  private readKeys: () => void = () => {};

  constructor() {
    super('Sea');
  }

  init(data: SeaData): void {
    this.level = data.level;
    this.speed = data.flags.speed;
    this.palette = paletteForLevel(data.level);
    this.controls = createInput();
    this.t = 0;
    this.fireCd = 0;
    this.laser = 1;
    this.hudMs = 0;
  }

  create(): void {
    drawSky(this, this.palette);
    this.bolts = new Bolts(this);
    this.buoy = new Buoy(this, 200, VIEW.seaY);
    this.water = this.add.graphics().setDepth(20);
    this.physics.world.timeScale = 1 / this.speed;

    const unbindKeys = this.bindKeyboard();
    const offBus = [
      bus.on('input:move', ({ pointerX }) => {
        this.controls.pointerX = pointerX;
      }),
      bus.on('input:hop', () => pressJump(this.controls)),
      bus.on('input:dive', () => pressDive(this.controls)),
    ];
    /* A paused scene misses key-up events, so reset Phaser's key states too,
       or a key released during the pause stays "down" and the buoy drifts. */
    const onResume = () => {
      clearBuffers(this.controls);
      this.input.keyboard?.resetKeys();
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);

    if (import.meta.env.DEV) {
      const s = this.buoy.state;
      window.__BUOY__ = {
        ...window.__BUOY__,
        buoy: () => ({ x: s.x, y: s.y, airborne: s.airborne, depth: s.depth }),
      };
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unbindKeys();
      for (const off of offBus) off();
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      if (window.__BUOY__) delete window.__BUOY__.buoy;
    });

    bus.emit('level:start', { level: this.level, name: this.palette.name });
  }

  private bindKeyboard(): () => void {
    const kb = this.input.keyboard;
    if (!kb) return () => {};
    kb.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
    const keys = kb.addKeys('LEFT,RIGHT,A,D') as Record<'LEFT' | 'RIGHT' | 'A' | 'D', Phaser.Input.Keyboard.Key>;
    this.readKeys = () => {
      this.controls.left = keys.LEFT.isDown || keys.A.isDown;
      this.controls.right = keys.RIGHT.isDown || keys.D.isDown;
    };
    const jump = () => pressJump(this.controls);
    const dive = () => pressDive(this.controls);
    const binds: [string, () => void][] = [
      ['keydown-SPACE', jump],
      ['keydown-UP', jump],
      ['keydown-W', jump],
      ['keydown-DOWN', dive],
      ['keydown-S', dive],
    ];
    for (const [event, fn] of binds) kb.on(event, fn);
    return () => {
      for (const [event, fn] of binds) kb.off(event, fn);
    };
  }

  update(_time: number, deltaMs: number): void {
    const dt = frameSeconds(deltaMs, this.speed);
    if (dt === 0) return;
    this.t += dt;
    this.readKeys();

    const step = this.buoy.update(
      toIntent(this.controls),
      dt,
      (x) => heightAt(x, this.t, SWELL_DAY),
      (x) => slopeAt(x, this.t, SWELL_DAY),
    );
    if (step.usedJump) this.controls.jumpBuf = 0;
    if (step.usedDive) this.controls.diveBuf = 0;
    tickInput(this.controls, dt);

    const s = this.buoy.state;
    this.fireCd -= dt;
    if (this.fireCd <= 0 && s.dive <= 0) {
      this.fireCd = fireInterval(false);
      const m = muzzle('vertical', s.x, s.y);
      this.bolts.fire(m.x, m.y, boltPattern(this.laser, 'vertical'), 'vertical');
    }
    this.bolts.update();
    this.drawWater();

    this.hudMs -= deltaMs;
    if (this.hudMs <= 0) {
      this.hudMs = 1000 / HUD.updateHz;
      bus.emit('hud:update', {
        hp: BUOY.maxHp,
        maxHp: BUOY.maxHp,
        score: 0,
        level: this.level,
        laser: this.laser,
        diveCharge: 1 - s.diveCd / BUOY.diveCd,
      });
    }
  }

  private drawWater(): void {
    const g = this.water;
    const p = this.palette;
    const step = 16;
    g.clear();

    g.fillStyle(hexToInt(p.seaMid), 0.82);
    g.beginPath();
    g.moveTo(0, VIEW.height);
    for (let x = 0; x <= VIEW.width + step; x += step) g.lineTo(x, heightAt(x, this.t, SWELL_DAY));
    g.lineTo(VIEW.width + step, VIEW.height);
    g.closePath();
    g.fillPath();

    g.fillStyle(hexToInt(p.seaDeep), 0.55);
    g.fillRect(0, VIEW.seaY + 60, VIEW.width, VIEW.height - VIEW.seaY - 60);

    g.lineStyle(3, hexToInt(p.crest), 0.9);
    g.beginPath();
    for (let x = 0; x <= VIEW.width + step; x += step) {
      const y = heightAt(x, this.t, SWELL_DAY);
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokePath();
  }
}
```

- [ ] **Step 7: `src/game/config.ts`**

```ts
import Phaser from 'phaser';
import { bus, type BusEvents } from './bus';
import { getDebugFlags } from './debug';
import { Boot } from './phaser-scenes/Boot';
import { Preload } from './phaser-scenes/Preload';
import { Sea, type SeaData } from './phaser-scenes/Sea';
import { VIEW } from './tuning';

/** Creates the Phaser game and wires React's bus commands to scenes.
    @returns teardown: removes listeners and destroys the game. */
export function createGame(parent: HTMLElement): () => void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: VIEW.width,
    height: VIEW.height,
    backgroundColor: '#0C3C6E',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade' },
    scene: [Boot, Preload, Sea],
  });

  const offs = [
    bus.on('game:start', ({ level }) => {
      const data: SeaData = { level, flags: getDebugFlags() };
      game.scene.start('Sea', data);
    }),
    bus.on('game:pause', () => game.scene.pause('Sea')),
    bus.on('game:resume', () => game.scene.resume('Sea')),
    bus.on('game:quit', () => game.scene.stop('Sea')),
  ];

  if (import.meta.env.DEV) {
    window.__BUOY__ = {
      ...window.__BUOY__,
      listenerCount: (event) => bus.listenerCount(event as keyof BusEvents),
    };
  }

  return () => {
    for (const off of offs) off();
    game.destroy(true);
  };
}
```

- [ ] **Step 8: `src/ui/GameHost.tsx`**

```tsx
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
```

- [ ] **Step 9: Temporary `src/App.tsx`** (debug autostart only; Task 10 replaces it)

```tsx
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
```

- [ ] **Step 10: `src/index.css`** (replace the empty file) and `index.html` title

```css
:root {
  color-scheme: dark;
  --bg: #04121c;
}

html,
body,
#root {
  margin: 0;
  height: 100%;
  background: var(--bg);
  overflow: hidden;
}

.stage {
  position: relative;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
}

.game-host {
  position: absolute;
  inset: 0;
}
```

In `index.html`, change `<title>fls200-game</title>` to `<title>BUOY DEFENDER</title>`.

- [ ] **Step 11: Build, lint, unit tests**

Run: `npm run build && npm run lint && npm test`
Expected: build succeeds (a chunk-size warning for Phaser is fine), lint clean, all unit tests pass.

- [ ] **Step 12: Manual check**

Run: `npm run dev`, open `http://localhost:5173/?level=1`.
Expected: day sky with sun, a moving swell, the yellow buoy riding it and firing green bolts upward every ~0.2 s. ← → / A D sail and stop at the lane edges; Space/↑/W hops, a second press in the air double-jumps; ↓/S dives under the water and resurfaces; a second dive right away does nothing. `?level=2` is teal (Baltic), `?level=3` purple (East China Sea). Browser console: no errors, no sprite warning (all six PNGs exist). Temporarily rename `src/assets/sprites/buoy.png` to `Buoy.png`, reload: the placeholder buoy appears and the console warns `placeholders in use: buoy; files matching no slot: Buoy.png`. Rename it back.

- [ ] **Step 13: Commit**

```bash
git add src/game/config.ts src/game/phaser-scenes src/game/world/sky.ts src/game/entities/Buoy.ts src/game/entities/Bolts.ts src/ui/GameHost.tsx src/App.tsx src/index.css index.html
git commit -m "feat(v3): Phaser 4 game with Sea scene, swell, buoy and laser" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: React shell: title, HUD, pause, settings, touch

**Files:**
- Create: `src/ui/TitleScreen.tsx`, `src/ui/PauseMenu.tsx`, `src/ui/Hud.tsx`, `src/ui/Settings.tsx`, `src/ui/TouchControls.tsx`, `src/ui/ui.css`
- Modify: `src/App.tsx` (replace)

**Interfaces:**
- Consumes: `bus`, `HudState` (Task 2); `loadSave`, `writeSave`, `SaveData`, `Settings` (Task 3); `getDebugFlags`, `wantsAutostart` (Task 4); `clientToLogicalX` (Task 7); `GameHost` (Task 9).
- Produces: screens `'title' | 'playing' | 'paused'`. Accessible names Task 11 relies on: buttons **"Start"** (enabled only after `boot:ready`; shows "Loading…" before), **"Resume"**, **"Quit"**; heading **"Paused"**; checkboxes **"Mute (M)"** and **"Reduce motion"**. Keys handled by React: P / Esc toggle pause, M toggles mute. Window blur and `document.hidden` auto-pause.

- [ ] **Step 1: `src/ui/Settings.tsx`**

```tsx
import type { Settings } from '../game/save';

export function SettingsPanel({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}) {
  return (
    <fieldset className="settings">
      <legend>Settings</legend>
      <label>
        <input type="checkbox" checked={settings.muted} onChange={(e) => onChange({ muted: e.target.checked })} />
        Mute (M)
      </label>
      <label>
        <input
          type="checkbox"
          checked={settings.reduceMotion}
          onChange={(e) => onChange({ reduceMotion: e.target.checked })}
        />
        Reduce motion
      </label>
    </fieldset>
  );
}
```

- [ ] **Step 2: `src/ui/TitleScreen.tsx`**

```tsx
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
```

- [ ] **Step 3: `src/ui/PauseMenu.tsx`**

```tsx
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
```

- [ ] **Step 4: `src/ui/Hud.tsx`**

```tsx
import type { HudState } from '../game/bus';

export function Hud({ hud, hi }: { hud: HudState; hi: number }) {
  return (
    <div className="hud">
      <div className="hud-hp" aria-label={`Hull ${hud.hp} of ${hud.maxHp}`}>
        {Array.from({ length: hud.maxHp }, (_, i) => (
          <span key={i} className={i < hud.hp ? 'pip on' : 'pip'} />
        ))}
      </div>
      <div className="hud-mid">
        <strong>{hud.score}</strong>
        <small>HI {Math.max(hi, hud.score)}</small>
        <small>LEVEL {hud.level}</small>
      </div>
      <div className="hud-right">
        <span>LASER {hud.laser}</span>
        <span className="meter" aria-label="Dive charge">
          <i style={{ width: `${Math.round(hud.diveCharge * 100)}%` }} />
        </span>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: `src/ui/TouchControls.tsx`**

```tsx
import { useState, type PointerEvent } from 'react';
import { bus } from '../game/bus';
import { clientToLogicalX } from '../game/input';

/** Drag anywhere to steer; HOP / DIVE buttons. Only on coarse pointers. */
export function TouchControls() {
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
      <div className="touch-buttons">
        <button onPointerDown={() => bus.emit('input:dive')}>DIVE</button>
        <button onPointerDown={() => bus.emit('input:hop')}>HOP</button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: `src/App.tsx`** (replace)

```tsx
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
      {screen === 'playing' && <TouchControls />}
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
```

- [ ] **Step 7: `src/ui/ui.css`**

```css
:root {
  --ink: #e9f4ff;
  --ink-dim: #9fb6c8;
  --accent: #f2d22e;
  --lidar: #9fe870;
  --panel: rgba(6, 26, 40, 0.86);
  --line: rgba(233, 244, 255, 0.18);
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  color: var(--ink);
}

.overlay {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 16px;
  background: radial-gradient(circle at 50% 40%, rgba(12, 60, 110, 0.55), rgba(4, 18, 28, 0.92));
}
.overlay.dim {
  background: rgba(4, 18, 28, 0.6);
  backdrop-filter: blur(2px);
}

.panel {
  display: grid;
  gap: 12px;
  justify-items: center;
  width: min(420px, 100%);
  padding: 24px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--panel);
  text-align: center;
}
.panel h1 {
  margin: 0;
  font-size: clamp(28px, 6vw, 44px);
  letter-spacing: 0.08em;
  color: var(--accent);
}
.panel h2 {
  margin: 0;
}
.tag,
.keys,
.hi {
  margin: 0;
  color: var(--ink-dim);
  font-size: 14px;
}

button {
  min-width: 160px;
  padding: 10px 18px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: transparent;
  color: var(--ink);
  font: inherit;
  cursor: pointer;
}
button.primary {
  border-color: var(--accent);
  background: var(--accent);
  color: #11202c;
  font-weight: 700;
}
button:disabled {
  opacity: 0.5;
  cursor: progress;
}
button:focus-visible {
  outline: 2px solid var(--lidar);
  outline-offset: 2px;
}

.settings {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 8px 14px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  text-align: left;
}
.settings legend {
  color: var(--ink-dim);
  font-size: 12px;
}

.hud {
  position: absolute;
  inset: 0 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 10px 16px;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
}
.hud-hp {
  display: flex;
  gap: 4px;
}
.pip {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  background: rgba(233, 244, 255, 0.2);
}
.pip.on {
  background: var(--accent);
}
.hud-mid {
  display: grid;
  justify-items: center;
}
.hud-mid strong {
  font-size: 22px;
}
.hud-right {
  display: grid;
  gap: 4px;
  justify-items: end;
  font-size: 13px;
}
.meter {
  width: 80px;
  height: 6px;
  border-radius: 3px;
  background: rgba(233, 244, 255, 0.2);
  overflow: hidden;
}
.meter i {
  display: block;
  height: 100%;
  background: var(--lidar);
}

.touch {
  position: absolute;
  inset: 0;
}
.touch-drag {
  position: absolute;
  inset: 0;
  touch-action: none;
}
.touch-buttons {
  position: absolute;
  right: 16px;
  bottom: 16px;
  display: flex;
  gap: 12px;
}
.touch-buttons button {
  min-width: 72px;
  height: 72px;
  border-radius: 50%;
  background: rgba(6, 26, 40, 0.6);
  touch-action: none;
}
```

- [ ] **Step 8: Build, lint, unit tests**

Run: `npm run build && npm run lint && npm test`
Expected: all succeed.

- [ ] **Step 9: Manual check**

Run: `npm run dev`, open `http://localhost:5173/`.
Expected: title card with "Loading…" that turns into "Start"; clicking Start shows the HUD (6 yellow hull pips, score 0, LEVEL 1, LASER 1, a dive meter that empties on dive and refills over 2.4 s). P or Esc opens "Paused" and freezes the sea; P again resumes. Switching browser tab pauses. M toggles the Mute checkbox, which survives a reload. Quit returns to the title. In devtools device mode (a touch device), HOP and DIVE buttons appear and dragging steers the buoy.

- [ ] **Step 10: Commit**

```bash
git add src/App.tsx src/ui
git commit -m "feat(v3): React shell with title, HUD, pause, settings and touch controls" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Playwright smoke tests

**Files:**
- Create: `playwright.config.ts`, `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: dev hooks `window.__BUOY__.buoy()` / `listenerCount()` (Task 9), UI names from Task 10, debug flags (Task 4).

- [ ] **Step 1: `playwright.config.ts`**

```ts
import { defineConfig, devices } from '@playwright/test';

const PORT = 5199;

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
```

- [ ] **Step 2: Write `e2e/smoke.spec.ts`**

```ts
import { expect, test, type Page } from '@playwright/test';

interface Snap {
  x: number;
  y: number;
  airborne: boolean;
  depth: number;
}

type Hook = { __BUOY__?: { buoy?: () => Snap; listenerCount?: (e: string) => number } };

const buoy = (page: Page) => page.evaluate(() => (window as unknown as Hook).__BUOY__?.buoy?.() ?? null);
const listeners = (page: Page, event: string) =>
  page.evaluate((e) => (window as unknown as Hook).__BUOY__?.listenerCount?.(e) ?? -1, event);
const canvases = (page: Page) => page.locator('canvas').count();

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function startFromTitle(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(() => buoy(page)).not.toBeNull();
}

test('boots to title with a single canvas and starts on click', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await startFromTitle(page);
  expect(await canvases(page)).toBe(1);
  await page.waitForTimeout(1000);
  expect(errors).toEqual([]);
});

test('the buoy sails, hops and dives', async ({ page }) => {
  await page.goto('/');
  await startFromTitle(page);

  const x0 = (await buoy(page))!.x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  expect((await buoy(page))!.x).toBeGreaterThan(x0 + 50);

  await page.keyboard.press('Space');
  await expect.poll(async () => (await buoy(page))!.airborne).toBe(true);
  await expect.poll(async () => (await buoy(page))!.airborne, { timeout: 3000 }).toBe(false);

  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await buoy(page))!.depth).toBeGreaterThan(5);
});

test('pause freezes the buoy until resumed', async ({ page }) => {
  await page.goto('/');
  await startFromTitle(page);
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();

  const x0 = (await buoy(page))!.x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  expect((await buoy(page))!.x).toBe(x0);

  await page.getByRole('button', { name: 'Resume' }).click();
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  expect((await buoy(page))!.x).toBeGreaterThan(x0 + 50);
});

test('start, quit, start keeps one canvas and one set of listeners', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await startFromTitle(page);
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Quit' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect.poll(() => buoy(page)).toBeNull();
  await startFromTitle(page);

  expect(await canvases(page)).toBe(1);
  expect(await listeners(page, 'input:hop')).toBe(1);
  expect(await listeners(page, 'game:start')).toBe(1);
  expect(errors).toEqual([]);
});

for (const level of [1, 2, 3]) {
  test(`debug flags autostart level ${level} without console errors`, async ({ page }, info) => {
    const errors = trackErrors(page);
    await page.goto(`/?level=${level}&god=1`);
    await expect.poll(() => buoy(page)).not.toBeNull();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: info.outputPath(`level-${level}.png`) });
    expect(errors).toEqual([]);
  });
}
```

- [ ] **Step 3: Run the smoke suite**

Run: `npm run test:e2e`
Expected: 7 tests PASS. If the "single canvas" or "listeners" tests fail, the fault is in `GameHost.tsx` or `config.ts` teardown (Review Focus 1). Fix it there; don't loosen the test.

- [ ] **Step 4: Full verification**

Run: `npm run build && npm run lint && npm test && npm run test:e2e`
Expected: everything passes.

- [ ] **Step 5: Commit**

```bash
git add playwright.config.ts e2e
git commit -m "test(v3): Playwright smoke for boot, controls, pause and debug flags" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Phase 1 done when

- `npm run build`, `npm run lint`, `npm test`, `npm run test:e2e` all pass.
- The owner can open the dev server, press Start, and sail, hop, double-jump, dive and fire on all three level palettes, pause/resume, toggle settings that persist, and quit back to the title (spec §10 phase 1, manual playtest).
