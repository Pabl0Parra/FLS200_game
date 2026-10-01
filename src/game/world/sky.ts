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
