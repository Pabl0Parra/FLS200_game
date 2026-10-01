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
