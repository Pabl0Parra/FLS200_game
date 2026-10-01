import type Phaser from 'phaser';
import { VIEW } from '../tuning';
import { hexToInt, type Palette } from './palettes';

/** Day sky gradient (cached per palette) and sun. The Director takes over in Phase 3.
    The texture runs the full height: below the horizon it is open-water colour, so
    the translucent swell layer never shows the bare game background through it. */
export function drawSky(scene: Phaser.Scene, p: Palette): void {
  const key = `sky:${p.name}`;
  const h = VIEW.seaY + 24;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, VIEW.width, VIEW.height);
    if (tex) {
      const ctx = tex.context;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, p.skyTop);
      g.addColorStop(0.55, p.skyMid);
      g.addColorStop(0.9, p.horizon);
      g.addColorStop(1, p.horizonGlow);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, h);
      /* under the translucent swell: ease from horizon glow into open water,
         so there is no seam where the sky gradient ends */
      const fade = 60;
      const w = ctx.createLinearGradient(0, h, 0, h + fade);
      w.addColorStop(0, p.horizonGlow);
      w.addColorStop(1, p.seaTop);
      ctx.fillStyle = w;
      ctx.fillRect(0, h, VIEW.width, fade);
      ctx.fillStyle = p.seaTop;
      ctx.fillRect(0, h + fade, VIEW.width, VIEW.height - h - fade);
      tex.refresh();
    }
  }
  scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(0);
  scene.add.circle(780, 110, 60, hexToInt(p.sunCore), 0.22).setDepth(1);
  scene.add.circle(780, 110, 30, hexToInt(p.sunCore), 1).setDepth(1);
}

/** Static depth shading over the swell layer: clear near the surface, deep sea colour at the bottom. */
export function drawDepth(scene: Phaser.Scene, p: Palette, depth: number): void {
  const key = `depth:${p.name}`;
  const top = VIEW.seaY + 6;
  const h = VIEW.height - top;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, VIEW.width, h);
    if (tex) {
      const ctx = tex.context;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `${p.seaDeep}00`);
      g.addColorStop(0.35, `${p.seaDeep}66`);
      g.addColorStop(1, `${p.seaDeep}E6`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, h);
      tex.refresh();
    }
  }
  scene.add.image(0, top, key).setOrigin(0, 0).setDepth(depth);
}
