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
