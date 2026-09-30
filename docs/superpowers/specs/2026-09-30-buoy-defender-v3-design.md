# BUOY DEFENDER v3.0: Design Spec

- **Date:** 2026-09-30
- **Branch:** `feature/v3.0`
- **Status:** approved in brainstorming; awaiting written-spec review

## 1. Goal

Drastically improve how the game feels. It is rebuilt on **Phaser 4** and gains three situational **backscenes** (Night, Storm, Port Approach) driven by a per-level day cycle. Each backscene changes both atmosphere and gameplay. Four new features come with it: the **LIDAR Scan Pulse**, **survey objectives**, a **game-feel juice pack**, and **procedural scene soundscapes**. All art goes through named **sprite slots**, so the owner's upcoming sprites drop in with no code changes.

### Success criteria
1. Each phase of a level (Day, Dusk, Night, Storm, Port Approach) is recognizable at a glance and by ear.
2. Night and Storm each demand a different way of playing (reading by pulse at night, riding and baiting in the storm).
3. It holds 60 fps at 960×540 on a mid-range laptop in the heaviest case: Storm with full rain and particles.
4. A missing sprite never breaks the game. A placeholder renders instead.
5. Dropping a correctly named PNG into `src/assets/sprites/` replaces its placeholder with no code change.

### Decisions (from brainstorming)
| Topic | Decision |
|---|---|
| Backscenes | 3 **situational** scenes: Night, Storm, Port Approach (boss) |
| Depth | Mechanics **and** atmosphere |
| Triggering | **Day cycle per level:** W1 Day → W2 Dusk → W3 Night → W4 Storm → Boss at Port Approach (dawn) |
| New features | Juice pack, soundscapes, Scan Pulse, survey objectives (all four) |
| Engine | **Phaser 4** (latest stable 4.2.1), full rewrite |
| UI | **React shell** (menus and HUD in the DOM) + Phaser canvas, joined by a typed event bus |
| Home | The Vite project. Single-file/artifact support is **dropped** |
| Port fidelity | **Rebalance freely.** The v2 numbers are a starting point, not a contract |
| Hero | The **yellow LIDAR buoy** stays the main character |
| Bosses | **THE SQUATTER** (L1) and **GOLIATH-056** (L2) stay. **DREADNOUGHT is removed.** L3 gets a **new boss slot** (the owner supplies name and art; attack design is below) |

### Non-goals
- Music tracks (a hook is left; out of scope).
- New locations, place names, or lore. The three seas and the Grotto stay; the boss-3 name comes from the owner.
- Single-file / Claude-artifact builds.
- Final art. Placeholders are generated in code until the owner's sprites land.
- Online features, accounts, or leaderboards.

## 2. Architecture

### Stack
Vite 8 + React 19 + TypeScript 6 + **Phaser 4**, with Vitest and Playwright for testing.

### Rendering
- **Logical resolution:** 960×540 (16:9). **Scale mode:** `FIT`, centered.
- **Renderer:** WebGL (`Phaser.AUTO`). Lighting, rain, and post-processing need WebGL. If the game falls back to Canvas, the effects step down gracefully: Night uses a flat darkness overlay with punched-out light circles, and post-processing is skipped.

### Module layout
```
src/
  main.tsx, App.tsx          React shell: mounts Phaser once, routes screens
  ui/                        TitleScreen, PauseMenu, GameOver, ResultCard (survey),
                             Hud, TouchControls, Settings (mute, reduce motion)
  game/
    bus.ts                   typed event bridge (React ⇄ Phaser)
    config.ts                Phaser.Game config
    tuning.ts                every balance number, grouped
    debug.ts                 dev-only URL flags (?level=&phase=&god=&speed=)
    assets/manifest.ts       sprite slots
    assets/placeholders.ts   code-drawn fallback textures, one per slot
    phaser-scenes/           Boot, Preload, Sea (main play), Grotto
    world/
      director.ts            day cycle → blended SceneParams (pure logic)
      backscenes/night.ts    Night visuals + mechanics hooks
      backscenes/storm.ts    Storm visuals + mechanics hooks
      backscenes/port.ts     Port Approach visuals + boss-intro cinematic
      sky.ts, water.ts       sky gradient, sun/moon; swell height function
      parallax.ts            far and near turbines, substations, coastline
      weather.ts             rain, lightning, fog layers
    entities/                Buoy, enemies/{scout,darter,gunner,bomber,tug,patrol},
                             bosses/{squatter,goliath,boss3}, Mine, Pickup,
                             EnergyCell, Chest, projectiles
    systems/
      waves.ts               wave budget + spawn queue (pure logic)
      combat.ts              damage, marks, stomps, splash
      scanPulse.ts           pulse cooldown, ring, marking (pure core)
      survey.ts              objective tracking (pure logic)
      juice.ts               hit-stop, camera shake/punch/roll, flashes
      soundscape.ts          procedural WebAudio beds + SFX, master bus
      save.ts                localStorage, versioned
  assets/sprites/            PNGs: current sprites extracted + owner's future art
```
Phaser's own screens are called **Phaser scenes**. Night, Storm, and Port Approach are **backscenes**. The two terms are never mixed.

### React ⇄ Phaser event bus
A typed `EventEmitter` in `bus.ts`. Neither side reaches into the other's internals.
- **Phaser → React:** `hud:update`, `level:start`, `phase:change`, `boss:intro`, `survey:progress`, `level:result`, `game:over`.
- **React → Phaser:** `game:start {fromCheckpoint}`, `game:pause`, `game:resume`, `game:quit`, `settings:change`, and touch inputs (`input:move`, `input:hop`, `input:dive`, `input:missile`, `input:scan`).
- HUD updates are throttled to about 8 per second, as in v2, to avoid React re-render churn.

### Sprite slots
Each slot in `manifest.ts` records:
- `key`, `file` (under `src/assets/sprites/`), recommended `size`, `anchor`
- optional `frames: {w, h, count, fps}` for animations
- a `placeholder` generator in `placeholders.ts`

Preload tries the file. On a load error, the placeholder texture is generated under the same key, so gameplay code only ever refers to keys. `SPRITES.md` lists every slot: purpose, size, anchor, frame layout, and whether real art exists yet. The current seven sprites are extracted from their base64 data URIs into PNG files at the start. DREADNOUGHT's sprite is not carried over.

### Physics
- Phaser **Arcade** physics for bodies and overlaps: bolts, bullets, pickups, stomp checks.
- The **swell stays custom:** `water.heightAt(x, t, params)` is a sum of sines whose amplitude, frequency, and speed come from the Director's output. The buoy, boats, mines, pickups, and boss all ride it.

### Saves
`localStorage` key `buoy-defender:v3`, holding `{hi, checkpoint, checkpointScore, bestSurvey: {[level]: 0..3}, settings: {muted, reduceMotion}}`. Unreadable data falls back to defaults. The v2 key is ignored.

## 3. Director and day cycle

### SceneParams (Director output, every frame)
`light` (0–1), `skyTint`, `sunAngle`, `moon` (0–1), `fog` (0–1), `rain` (0–1), `wind` (−1 to 1), `swellAmp`, `swellFreq`, `swellSpeed`, `lightningRate` (strikes per second), `rogueWaveRate`, `darkness` (0–1, the Night gameplay mask), `cinematic` (0–1, letterbox and camera push), `ambience` (gain for each soundscape layer).

### Timeline
| Level phase | Target preset | Transition |
|---|---|---|
| Wave 1 | **Day** (baseline) | none at level start |
| Wave 2 | **Dusk** | ~6 s blend at wave start |
| Wave 3 | **Night** | ~6 s |
| Wave 4 | **Storm** | ~6 s. Night fades as clouds roll in and lightning takes over as the light source |
| Boss | **Port Approach** (dawn) | ~4 s, plus the 2.5 s boss intro |

- **Blending:** each preset is a full `SceneParams` value. The Director eases from the current values toward the target preset with smoothstep over the transition time. The blend is a **pure function**, `blend(from, to, t)`, which makes it unit-testable.
- **Palette:** the level palette (North Sea, Baltic, or East China Sea colors from v2) is the base. Director lighting and tint are applied on top.
- **Grotto:** exempt from the cycle. The Director is paused while the player is in it, and the Grotto uses its own fixed look.

## 4. Backscenes

### 4.1 NIGHT (wave 3)
**Look**
- Star field and moon, with a moon path glittering on dark water.
- The turbines' red aviation lights blink **in sync** across the park.
- The substation is lit, and the buoy has deck lights.
- The buoy's wake glows with bioluminescence.

**Play**
- **Darkness:** a darkness mask at `darkness` strength. Light comes from the buoy's glow radius (about 140 px), the upward LIDAR beam cone, explosions, and pulse-marked targets.
- **Enemies** render only their red nav lights until something lights them.
- **Mines** are nearly invisible, with only a faint periodic blink.
- **Scan Pulse** is the key tool: it reveals and marks everything it touches for 2.5 s.
- **Score:** kills at night are worth ×1.5.
- **Budget:** the wave's enemy budget is reduced (tuning: `night.budgetMul`, starting at 0.8).

### 4.2 STORM (wave 4)
**Look**
- A low cloud deck, with rain slanted by the wind (particles) and lens droplets (sprites on the camera layer).
- Whitecaps and spray.
- Lightning: a full-screen flash, then thunder 0.3–1.5 s later.
- The turbines slow down and **park their blades**.

**Play**
- **Swell:** about 2× amplitude and 1.4× speed. A hop within ±60 ms of a crest peak gets a crest boost (×1.35 hop velocity).
- **Wind:** a sideways force on the buoy (`storm.windPush`) and on drones. Drones wobble, and each has a small chance to spin out and crash.
- **Lightning strikes:** first a 0.8 s telegraph (a glowing column on the water), then a strike that damages everything in the column, the buoy **and enemies**. The design intent is to bait drones into strikes.
- **Rogue wave:** a big telegraphed wave rolls in from the right. Dive under it (safe), or hop at its crest for a big launch. It knocks back and damages the buoy (1 HP) if taken head-on.
- **Budget:** reduced (tuning: `storm.budgetMul`, starting at 0.75).

### 4.3 PORT APPROACH (boss)
**Look**
- Dawn: sunrise, harbor mist.
- The coast slides in with the town, gantry cranes, lighthouse, and breakwater with its green entry light.
- The lighthouse beam fades as it gets light.
- Gulls.

**Boss intro (2.5 s cinematic)**
- The player can't be hurt and input is locked.
- Letterbox bars slide in and the camera pushes to about 1.08 toward the boss.
- A foghorn plays and the "⚠ NAME ⚠" card appears.
- The buoy **visibly animates its LIDAR rotating to horizontal**.
- Then the bars release, control returns, and the duel begins.

## 5. Bosses

Each boss has its own attack kit (in v2 they shared one). All numbers live in `tuning.ts`.

| Boss | Level | Kit | Teaches |
|---|---|---|---|
| **THE SQUATTER** | 1 | Skimmer volleys along the surface (dive under), and summons rogue work tugs | Diving |
| **GOLIATH-056** | 2 | Mortar barrages (hop and move), and lays a **ring of mines** around itself that must be pulsed to see and threaded | Hopping + pulse reading |
| **BOSS 3 slot** | 3 | **Phase 1 "Lights Out"** (100–50% HP): forces the arena into Night mid-duel, so the fight is played by pulse. **Phase 2 "Tempest"** (50–0%): calls the Storm, with swells and lightning that must be baited onto the boss for bonus damage | Final exam of both backscenes |

- **Boss 3 placeholder:** display name "BOSS 3" and a placeholder sprite until the owner supplies a name and art. These are the only two open items it has.
- **Later levels** (4 and up) cycle through the three bosses with v2-style scaling (HP and attack rate grow per loop).

## 6. New features

### 6.1 LIDAR Scan Pulse
- **Input:** `E` key, or a SCAN touch button.
- **Cooldown:** `pulse.cooldown`, starting at 6 s, shown as a ring on the HUD.
- **Ring:** expands from the buoy from 0 to `pulse.radius` (≈420 px) over 0.6 s, in the LIDAR cyan-green.
- **Marking:** anything the ring front crosses is **marked** for `pulse.markTime` (2.5 s):
  - Enemies and the boss get an outline and a marker, and take ×`pulse.markDmgMul` (1.5) damage.
  - At Night, marked targets are fully lit.
  - Mines, including submerged ones, show a ghost outline and a warning ring.
  - Survey targets register a scan (§6.2).
- **Pure core:** `scanPulse.ts` exposes `ringRadiusAt(t)` and `hits(ringPrev, ringNow, targets)` for unit tests.

### 6.2 Survey objectives
There are three fixed objectives per level, one tied to each backscene:

| # | Objective | Tied to | How |
|---|---|---|---|
| 1 | Scan **3 substations** | Day / Dusk | pulse ring crosses a substation |
| 2 | Scan **5 turbines during Night** | Night | pulse ring crosses a near turbine while `phase = night` |
| 3 | **Storm data:** scan during a lightning strike or rogue wave | Storm | pulse is active while a strike or rogue wave is live |

- **Per objective:** a score bonus (`survey.bonus`).
- **All three:** **SURVEY COMPLETE**, with a carry-over reward into the next level: +1 missile capacity, or +1 laser level if missiles are already at max.
- **Result card:** at level clear, React shows the objectives ticked off plus the bonus. The best result per level is saved.
- **Pure core:** `survey.ts` is a reducer, `(state, event) → state`, which makes it unit-testable.

### 6.3 Juice pack
- **Hit-stop** (time scale about 0.05):
  - kill: 40 ms
  - stomp: 70 ms
  - boss phase change or death: 120 ms
- **Camera:**
  - shake scaled to each event
  - a 1.03 zoom punch for 120 ms on missile impact
  - letterbox and push during boss intros
  - a Storm roll of ±0.6° that follows the swell
- **Impacts:** white hit flash (tint fill), popping damage numbers (tween scale and fade), squash-and-stretch on the buoy when it hops and lands.
- **Particles:** Phaser emitters for splash, spray, sparks, rain, the bioluminescent wake, and explosions.
- **Reduce motion setting:** disables shake, roll, zoom punches, and full-screen flashes. Lightning becomes a soft sky brightening.

### 6.4 Scene soundscapes
- **Engine:** procedural WebAudio, using the same synthesis style as v2's sound effects, on Phaser's audio context. One master bus: gain → compressor → out.
- **Layers** (continuous; gains are driven by the Director's `ambience` values and crossfaded):
  - **Day:** surf wash, occasional gull chirps.
  - **Dusk:** lower surf, softer.
  - **Night:** low swell rumble, a quiet pad, and a distant **bell-buoy clang** at random 6–14 s intervals.
  - **Storm:** filtered-noise rain that scales with `rain`, a wind howl (band-pass noise with an LFO), and **thunder** timed off each lightning event.
  - **Port:** harbor ambience, and a **foghorn** for the boss intro.
- **Sound effects:** all v2 effects are ported (shoot, hit, explode, splash, power, hurt, jump, dive, stomp, ding, level clear, warp, sparkle, double jump, launch, boom), plus new ones: pulse ping, mark lock, survey tick, lightning crack, rogue-wave rumble.
- **Mute:** saved. A music hook exists (`soundscape.setMusic(track | null)`) but no music ships.

## 7. Carried over from v2 (rebalance allowed)
- **Buoy:** sail, hop plus one air jump, stomp bounce, dive (with cooldown), auto-firing LIDAR (vertical in open water, horizontal in duels), ballistic missiles (F), shield, rapid fire, laser levels 1–4, and a capsize animation on death.
- **Enemies:** scout, darter, gunner, bomber (drops mines), work tug, patrol vessel. Mines can never be stomped.
- **Pickups** (laser, rapid, shield, repair, missile) and energy cells.
- **Whirlpool portal → Grotto:** timed pearls and chests, and the Grotto's Blessing on exit.
- **Waves:** 4 per level, then the boss. Checkpoint at each level clear. Combo multiplier. High score.
- **Controls:** ← → / A D, ↑ / W / Space, ↓ / S, F, **E (new)**, P, M. Touch: drag plus buttons, with a new SCAN button.

## 8. Error handling
- **Missing or failed sprite:** a placeholder texture under the same key, plus a single console warning listing missing slots (dev only).
- **WebGL unavailable:** Canvas fallback with degraded effects (§2).
- **AudioContext blocked:** audio initializes on the first user gesture (the start button), as in v2. If that fails, the game runs silently.
- **Corrupt or old save:** defaults. Never throws.
- **Tab hidden or blurred:** auto-pause, as in v2. The frame-time delta is clamped (≤ 33 ms) so a resumed tab never tunnels through collisions.

## 9. Testing
- **Vitest (pure logic):**
  - `director.blend` and preset selection per phase
  - `waves` budget and queue (including the Night/Storm multipliers)
  - `survey` reducer
  - `scanPulse` ring and hits
  - `combat` mark multiplier
  - `save` read, defaults, and corruption
  - `tuning` sanity checks (positive rates, cooldown ≥ ring time)
- **Playwright smoke:** for each `phase ∈ {day, dusk, night, storm, port}` × `level ∈ {1, 2, 3}`, load `?level=L&phase=P&god=1`, run 3 s, screenshot, and **fail on any console error**.
- **Manual playtest checklist per build phase:** feel is judged by the owner.
- **Performance:** sample the frame rate in Storm at maximum rain in the smoke run and log it; target 60 fps.

## 10. Build phases (each ends playable)
1. **Foundation:** React shell, Phaser setup, bus, manifest and placeholders, sprite extraction, water, the buoy's movement, hop, dive, and laser. Saves. Debug flags.
2. **Combat port:** enemies, mines, pickups, missiles, waves, THE SQUATTER, GOLIATH-056, the Grotto, HUD and menus. v3 is playable end to end.
3. **Director:** Day and Dusk presets, **NIGHT, and the Scan Pulse** (Night depends on the pulse).
4. **STORM:** swell, wind, lightning, and the rogue wave.
5. **PORT APPROACH:** boss intro cinematic, each boss's attack kit, and the **Boss 3** slot with both phases.
6. **Survey objectives** and the result card.
7. **Juice pack, soundscapes, and Reduce motion.**
8. **Rebalance pass,** `SPRITES.md` finalized, old `src/components/BuoyDefender.tsx` deleted, and the trailer capture tooling (`intro/tools`) pointed at v3's debug flags.

`BuoyDefender.tsx` stays in the tree as a reference until phase 2 is done, and is deleted in phase 8.

## 11. Open items (owner-supplied, non-blocking)
- **Boss 3:** name and sprite.
- **New sprites:** for any slot. Placeholders keep everything playable until they arrive.
