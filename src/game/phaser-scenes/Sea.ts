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
import { drawDepth, drawSky } from '../world/sky';
import { WindPark } from '../world/windpark';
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
  private park!: WindPark;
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
    this.park = new WindPark(this, this.palette, SWELL_DAY, this.level);
    this.bolts = new Bolts(this);
    this.buoy = new Buoy(this, 200, VIEW.seaY);
    this.water = this.add.graphics().setDepth(20);
    drawDepth(this, this.palette, 20.5);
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
       or a key released during the pause stays "down" and the buoy drifts.
       Key captures (preventDefault on Space/arrows) are page-wide, so they are
       only on while playing: menus need Space for buttons and checkboxes. */
    const onResume = () => {
      clearBuffers(this.controls);
      this.input.keyboard?.resetKeys();
      this.input.keyboard?.enableGlobalCapture();
    };
    const onPause = () => this.input.keyboard?.disableGlobalCapture();
    this.input.keyboard?.enableGlobalCapture();
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.events.on(Phaser.Scenes.Events.PAUSE, onPause);

    if (import.meta.env.DEV) {
      const s = this.buoy.state;
      window.__BUOY__ = {
        ...window.__BUOY__,
        buoy: () => ({ x: s.x, y: s.y, airborne: s.airborne, depth: s.depth, airJumps: s.airJumps }),
      };
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unbindKeys();
      for (const off of offBus) off();
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      this.events.off(Phaser.Scenes.Events.PAUSE, onPause);
      onPause();
      if (window.__BUOY__) delete window.__BUOY__.buoy;
    });

    bus.emit('level:start', { level: this.level, name: this.palette.name });
  }

  private bindKeyboard(): () => void {
    const kb = this.input.keyboard;
    if (!kb) return () => {};
    /* capture only the keys that would scroll the page; letters stay free */
    kb.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
    const keys = kb.addKeys('LEFT,RIGHT,A,D', false) as Record<'LEFT' | 'RIGHT' | 'A' | 'D', Phaser.Input.Keyboard.Key>;
    this.readKeys = () => {
      this.controls.left = keys.LEFT.isDown || keys.A.isDown;
      this.controls.right = keys.RIGHT.isDown || keys.D.isDown;
    };
    /* one press, one action: ignore OS auto-repeat while a key is held */
    const jump = (e: KeyboardEvent) => {
      if (!e.repeat) pressJump(this.controls);
    };
    const dive = (e: KeyboardEvent) => {
      if (!e.repeat) pressDive(this.controls);
    };
    const binds: [string, (e: KeyboardEvent) => void][] = [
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
    this.park.update(dt, this.t, SWELL_DAY);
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
