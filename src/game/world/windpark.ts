import type Phaser from 'phaser';
import { PARK, VIEW } from '../tuning';
import { mixHex, type Palette } from './palettes';
import { aviationLight, fillLayer, seeded, stepLayer, type LayerSpec, type ParkItem, type Rand } from './parallax';
import { heightAt, type Swell } from './water';

/* The offshore wind park behind the play: far, mid and near turbine rows plus
   substations, each its own parallax layer. Everything is drawn once per palette
   into one atlas (each layer haze-mixed toward the horizon); per frame only
   positions, rotor angles and the synchronised aviation lights change. */

type TurbineLayer = 'far' | 'mid' | 'near';

/* Turbine texture geometry, in texture px at scale 1. */
const T = { w: 64, h: 300, cx: 32, sea: 262, tpTop: 230, towerTop: 46, hubY: 36, lightY: 25 } as const;
const ROTOR = { size: 210, blade: 96 } as const;
/* Substation texture geometry. */
const SUB = { w: 300, h: 214, cx: 150, sea: 186 } as const;

const DEPTH: Record<TurbineLayer | 'substation', number> = { far: 2, substation: 2.5, mid: 3, near: 4 };

interface TurbineColors {
  tower: string;
  shade: string;
  blade: string;
  tp: string;
  pile: string;
  accent: string;
}

function colorsFor(p: Palette, haze: number): TurbineColors {
  const h = (c: string) => mixHex(c, p.horizon, haze);
  return {
    tower: h(p.nearT),
    shade: h(mixHex(p.nearT, '#5A7A96', 0.35)),
    blade: h(p.blade),
    tp: h('#F2C230'),
    pile: h('#2B3A46'),
    accent: h(p.nearTAccent),
  };
}

function drawTower(ctx: CanvasRenderingContext2D, c: TurbineColors, detailed: boolean): void {
  const { cx } = T;
  /* monopile, running down into the water */
  ctx.fillStyle = c.pile;
  ctx.fillRect(cx - 7, T.sea - 6, 14, T.h - T.sea + 6);

  /* yellow transition piece with its work platform and boat landing */
  ctx.fillStyle = c.tp;
  ctx.fillRect(cx - 9, T.tpTop, 18, T.sea - T.tpTop + 2);
  if (detailed) {
    ctx.fillStyle = c.pile;
    ctx.fillRect(cx - 22, T.tpTop - 3, 44, 4);
    ctx.strokeStyle = c.tp;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const x of [-21, -11, 11, 21]) {
      ctx.moveTo(cx + x, T.tpTop - 3);
      ctx.lineTo(cx + x, T.tpTop - 11);
    }
    ctx.moveTo(cx - 21, T.tpTop - 11);
    ctx.lineTo(cx + 21, T.tpTop - 11);
    ctx.stroke();
    ctx.strokeStyle = c.pile;
    ctx.beginPath();
    ctx.moveTo(cx - 13, T.tpTop + 2);
    ctx.lineTo(cx - 13, T.sea + 8);
    ctx.moveTo(cx - 16, T.tpTop + 2);
    ctx.lineTo(cx - 16, T.sea + 8);
    for (let y = T.tpTop + 6; y < T.sea + 8; y += 5) {
      ctx.moveTo(cx - 16, y);
      ctx.lineTo(cx - 13, y);
    }
    ctx.stroke();
  }

  /* tapered tower, lit from the left */
  const g = ctx.createLinearGradient(cx - 7, 0, cx + 7, 0);
  g.addColorStop(0, c.tower);
  g.addColorStop(0.55, c.tower);
  g.addColorStop(1, c.shade);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 6.5, T.tpTop);
  ctx.lineTo(cx - 3.4, T.towerTop);
  ctx.lineTo(cx + 3.4, T.towerTop);
  ctx.lineTo(cx + 6.5, T.tpTop);
  ctx.closePath();
  ctx.fill();

  /* nacelle, behind the rotor hub */
  ctx.fillStyle = c.shade;
  ctx.beginPath();
  ctx.roundRect(cx - 12, T.hubY - 9, 30, 18, 6);
  ctx.fill();
  ctx.fillStyle = c.tower;
  ctx.beginPath();
  ctx.roundRect(cx - 12, T.hubY - 9, 30, 10, [6, 6, 2, 2]);
  ctx.fill();
}

function drawRotor(ctx: CanvasRenderingContext2D, c: TurbineColors, detailed: boolean): void {
  const r = ROTOR.size / 2;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(r, r);
    ctx.rotate((i * Math.PI * 2) / 3);
    /* airfoil: a broad chord near the root tapering to a fine tip. The trailing
       half sits in shade and a thin shaded outline keeps the white blade readable
       against pale sky near the horizon. */
    const blade = () => {
      ctx.beginPath();
      ctx.moveTo(-2, -6);
      ctx.quadraticCurveTo(-6, -30, -1.8, -ROTOR.blade);
      ctx.quadraticCurveTo(0, -ROTOR.blade - 2.5, 1.8, -ROTOR.blade);
      ctx.quadraticCurveTo(13, -26, 2.5, -6);
      ctx.closePath();
    };
    blade();
    ctx.fillStyle = c.blade;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = c.shade;
    ctx.stroke();
    ctx.fillStyle = c.shade;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(0.6, -6);
    ctx.quadraticCurveTo(1.5, -40, 0.4, -ROTOR.blade);
    ctx.lineTo(1.8, -ROTOR.blade);
    ctx.quadraticCurveTo(13, -26, 2.5, -6);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    if (detailed) {
      /* red tip markings, as on real offshore blades */
      ctx.fillStyle = '#E8423F';
      ctx.beginPath();
      ctx.moveTo(2.2, -ROTOR.blade + 12);
      ctx.quadraticCurveTo(1.9, -ROTOR.blade + 4, 1.6, -ROTOR.blade);
      ctx.quadraticCurveTo(0, -ROTOR.blade - 2, -1.6, -ROTOR.blade);
      ctx.lineTo(-1.6, -ROTOR.blade + 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  /* hub and nose cone */
  ctx.fillStyle = c.blade;
  ctx.beginPath();
  ctx.arc(r, r, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.shade;
  ctx.beginPath();
  ctx.arc(r + 1.5, r + 1.5, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

/* v2's substation, redrawn at scale 1 with the waterline at SUB.sea. */
function drawSubstation(ctx: CanvasRenderingContext2D, p: Palette, haze: number): void {
  const h = (c: string) => mixHex(c, p.horizon, haze);
  const x = SUB.cx;
  const deckY = SUB.sea - 118;
  ctx.fillStyle = h('#27414F');
  ctx.fillRect(x - 70, deckY, 15, SUB.sea - deckY + 26);
  ctx.fillRect(x + 55, deckY, 15, SUB.sea - deckY + 26);
  ctx.fillStyle = h('#F2C230');
  ctx.fillRect(x - 72, SUB.sea - 22, 19, 22);
  ctx.fillRect(x + 53, SUB.sea - 22, 19, 22);
  ctx.fillStyle = h('#1B3A50');
  ctx.fillRect(x - 100, deckY - 12, 200, 14);
  ctx.fillStyle = h('#E9EEF2');
  ctx.fillRect(x - 92, deckY - 64, 56, 52);
  ctx.fillStyle = h('#C9D3DB');
  ctx.fillRect(x - 30, deckY - 50, 38, 38);
  ctx.fillStyle = h('#DDE4EA');
  ctx.fillRect(x + 14, deckY - 40, 30, 28);
  ctx.strokeStyle = h('#27414F');
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 56, deckY - 64);
  ctx.lineTo(x - 56, deckY - 100);
  ctx.lineTo(x - 16, deckY - 88);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 52, deckY - 12);
  ctx.lineTo(x + 64, deckY - 96);
  ctx.moveTo(x + 88, deckY - 12);
  ctx.lineTo(x + 76, deckY - 96);
  ctx.moveTo(x + 64, deckY - 96);
  ctx.lineTo(x + 76, deckY - 96);
  ctx.moveTo(x + 55, deckY - 36);
  ctx.lineTo(x + 85, deckY - 36);
  ctx.moveTo(x + 58, deckY - 62);
  ctx.lineTo(x + 82, deckY - 62);
  ctx.stroke();
  /* helideck */
  ctx.fillStyle = h('#27414F');
  ctx.fillRect(x + 92, deckY - 34, 46, 6);
  ctx.beginPath();
  ctx.moveTo(x + 96, deckY - 28);
  ctx.lineTo(x + 92, deckY - 12);
  ctx.stroke();
}

interface AtlasFrame {
  name: string;
  w: number;
  h: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

/* The whole park is ONE canvas texture with named frames, so interleaved park
   quads share a texture. With ~15 separate textures, Phaser 4's multi-texture
   batching dropped triangles from rotor quads (seen on SwiftShader at any
   maxTextures above 4); one atlas keeps the frame to a handful of textures. */
function buildAtlas(scene: Phaser.Scene, key: string, frames: AtlasFrame[]): string {
  if (scene.textures.exists(key)) return key;
  const pad = 2;
  const width = frames.reduce((n, fr) => n + fr.w + pad, pad);
  const height = Math.max(...frames.map((fr) => fr.h)) + pad * 2;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return key;
  const ctx = tex.context;
  let x = pad;
  for (const fr of frames) {
    ctx.save();
    ctx.translate(x, pad);
    ctx.beginPath();
    ctx.rect(0, 0, fr.w, fr.h);
    ctx.clip();
    fr.draw(ctx);
    ctx.restore();
    tex.add(fr.name, 0, x, pad, fr.w, fr.h);
    x += fr.w + pad;
  }
  tex.refresh();
  return key;
}

function drawLight(ctx: CanvasRenderingContext2D): void {
  const g = ctx.createRadialGradient(6, 6, 0, 6, 6, 6);
  g.addColorStop(0, '#FFD0D0');
  g.addColorStop(0.35, '#FF4B4B');
  g.addColorStop(1, 'rgba(255, 75, 75, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 12, 12);
}

function drawFoam(ctx: CanvasRenderingContext2D, p: Palette): void {
  ctx.fillStyle = p.crest;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.ellipse(20, 4, 19, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function parkAtlas(scene: Phaser.Scene, p: Palette): string {
  const frames: AtlasFrame[] = [];
  for (const layer of ['far', 'mid', 'near'] as const) {
    const c = colorsFor(p, PARK[layer].haze);
    frames.push(
      { name: `tower-${layer}`, w: T.w, h: T.h, draw: (ctx) => drawTower(ctx, c, layer !== 'far') },
      { name: `rotor-${layer}`, w: ROTOR.size, h: ROTOR.size, draw: (ctx) => drawRotor(ctx, c, layer === 'near') },
    );
  }
  frames.push(
    { name: 'substation', w: SUB.w, h: SUB.h, draw: (ctx) => drawSubstation(ctx, p, PARK.substation.haze) },
    { name: 'light', w: 12, h: 12, draw: drawLight },
    { name: 'foam', w: 40, h: 8, draw: (ctx) => drawFoam(ctx, p) },
  );
  return buildAtlas(scene, `park:${p.name}`, frames);
}

interface TurbineView {
  tower: Phaser.GameObjects.Image;
  rotor: Phaser.GameObjects.Image;
  light: Phaser.GameObjects.Image;
  foam: Phaser.GameObjects.Image | null;
}

interface Row<V> {
  spec: LayerSpec;
  items: ParkItem[];
  views: Map<ParkItem, V>;
  make: (it: ParkItem) => V;
  place: (it: ParkItem, v: V) => void;
  destroy: (v: V) => void;
}

export class WindPark {
  private readonly scene: Phaser.Scene;
  private readonly rand: Rand;
  private readonly atlas: string;
  private readonly rows: Row<unknown>[] = [];
  private lightOn = 1;
  private t = 0;
  private swell: Swell;

  constructor(scene: Phaser.Scene, palette: Palette, swell: Swell, seed: number) {
    this.scene = scene;
    this.swell = swell;
    this.rand = seeded(seed);
    this.atlas = parkAtlas(scene, palette);
    this.addSubstations();
    for (const layer of ['far', 'mid', 'near'] as const) this.addTurbines(layer);
  }

  update(dt: number, t: number, swell: Swell): void {
    this.t = t;
    this.swell = swell;
    this.lightOn = aviationLight(t);
    for (const row of this.rows) this.stepRow(row, dt);
  }

  private stepRow<V>(row: Row<V>, dt: number): void {
    row.items = stepLayer(row.items, row.spec, dt, PARK.scroll, VIEW.width, this.rand);
    const live = new Set(row.items);
    for (const [it, v] of row.views) {
      if (!live.has(it)) {
        row.destroy(v);
        row.views.delete(it);
      }
    }
    for (const it of row.items) {
      let v = row.views.get(it);
      if (!v) {
        v = row.make(it);
        row.views.set(it, v);
      }
      row.place(it, v);
    }
  }

  private addRow<V>(row: Omit<Row<V>, 'items' | 'views'>): void {
    const full: Row<V> = { ...row, items: fillLayer(row.spec, VIEW.width, this.rand), views: new Map() };
    this.rows.push(full as Row<unknown>);
    this.stepRow(full, 0);
  }

  private image(frame: string, depth: number): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, this.atlas, frame).setDepth(depth);
  }

  private addTurbines(layer: TurbineLayer): void {
    const spec = PARK[layer];
    const depth = DEPTH[layer];
    const alpha = layer === 'far' ? 0.85 : 1;
    const lightScale = layer === 'far' ? 0.4 : 0.75;

    this.addRow<TurbineView>({
      spec,
      make: () => ({
        tower: this.image(`tower-${layer}`, depth).setOrigin(T.cx / T.w, T.sea / T.h).setAlpha(alpha),
        rotor: this.image(`rotor-${layer}`, depth).setAlpha(alpha),
        light: this.image('light', depth).setScale(lightScale),
        /* foam where the monopile meets the swell, above the water layer */
        foam: layer === 'far' ? null : this.image('foam', 21),
      }),
      place: (it, v) => {
        const s = it.scale;
        const hubY = VIEW.seaY + (T.hubY - T.sea) * s;
        v.tower.setPosition(it.x, VIEW.seaY).setScale(s);
        v.rotor.setPosition(it.x, hubY).setScale(s).setRotation(it.angle);
        v.light.setPosition(it.x + 4 * s, VIEW.seaY + (T.lightY - T.sea) * s).setAlpha(this.lightOn);
        v.foam?.setPosition(it.x, heightAt(it.x, this.t, this.swell) + 1).setScale(s, 1);
      },
      destroy: (v) => {
        v.tower.destroy();
        v.rotor.destroy();
        v.light.destroy();
        v.foam?.destroy();
      },
    });
  }

  private addSubstations(): void {
    const depth = DEPTH.substation;
    this.addRow<{ body: Phaser.GameObjects.Image; light: Phaser.GameObjects.Image }>({
      spec: PARK.substation,
      make: () => ({
        body: this.image('substation', depth).setOrigin(SUB.cx / SUB.w, SUB.sea / SUB.h),
        light: this.image('light', depth).setScale(0.6),
      }),
      place: (it, v) => {
        v.body.setPosition(it.x, VIEW.seaY).setScale(it.scale);
        v.light.setPosition(it.x + 70 * it.scale, VIEW.seaY - 218 * it.scale).setAlpha(this.lightOn);
      },
      destroy: (v) => {
        v.body.destroy();
        v.light.destroy();
      },
    });
  }
}
