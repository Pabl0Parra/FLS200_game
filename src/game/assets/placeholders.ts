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
