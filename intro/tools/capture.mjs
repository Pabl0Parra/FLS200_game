/**
 * Trailer gameplay capture for BUOY DEFENDER (shots 3–9 of intro/shotlist.md).
 *
 * Runs the game under Vite dev, freezes wall-clock time, and steps the game
 * loop with a virtual clock (60 Hz sim, every 2nd frame kept → 30 fps).
 * Math.random is seeded per shot so every take is reproducible. Each shot is
 * staged through the dev-only `window.__bd` handle in BuoyDefender.tsx and
 * driven by scripted input. Frames stream as JPEG straight into ffmpeg.
 *
 *   node capture.mjs              # all shots → intro/clips/shotNN.mp4
 *   node capture.mjs 5 8          # only shots 5 and 8
 *   node capture.mjs --preview    # contact sheets only → intro/tools/preview/
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';
import { chromium } from 'playwright';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const CLIPS = resolve(ROOT, 'intro/clips');
const PREVIEW = resolve(HERE, 'preview');
const PORT = 5199;
const FPS = 30;
const SUBSTEPS = 2; // 60 Hz simulation under the game's 0.033 s dt clamp

const args = process.argv.slice(2);
const preview = args.includes('--preview');
const only = args.filter((a) => /^\d+$/.test(a)).map(Number);

/* ------------------------------------------------------------------ */
/* Shots: setup runs in-page once, events fire at t seconds (in-page)   */
/* Each fn receives (bd, g) — the dev handle and the live Game.         */
/* ------------------------------------------------------------------ */
const SHOTS = [
  {
    n: 3,
    name: 'lase-the-sky',
    seed: 3,
    dur: 6,
    setup: (bd, g) => {
      g.player.laser = 2;
      for (const x of [930, 1010, 1100, 1180]) {
        bd.spawnEnemy(g, 'scout');
        g.enemies[g.enemies.length - 1].x = x - 180;
      }
    },
    events: [
      { t: 0.2, fn: (bd) => bd.inputRef.current.keys.add('ArrowRight') },
      { t: 0.8, fn: (bd) => bd.inputRef.current.keys.delete('ArrowRight') },
      {
        t: 2.4,
        fn: (bd, g) => {
          bd.spawnEnemy(g, 'gunner');
          bd.spawnEnemy(g, 'scout');
        },
      },
    ],
  },
  {
    n: 4,
    name: 'hop-stomp-missile',
    seed: 4,
    dur: 5,
    setup: (bd, g) => {
      activeWave(g, 3);
      g.player.laser = 2;
      bd.spawnEnemy(g, 'jetski');
      g.enemies.at(-1).x = 560;
      bd.spawnEnemy(g, 'patrol');
      g.enemies.at(-1).x = 860;
      g.enemies.at(-1).fireT = 99; // no mortar on the player mid-shot
      bd.spawnEnemy(g, 'scout');
      g.enemies.at(-1).x = 700;
    },
    events: [
      { t: 0.55, fn: (bd) => (bd.inputRef.current.jumpBuf = 0.12) },
      { t: 2.3, fn: (bd) => (bd.inputRef.current.missileBuf = 0.15) },
    ],
  },
  {
    n: 5,
    name: 'the-dive',
    seed: 5,
    dur: 5,
    setup: (bd, g) => {
      activeWave(g, 4);
      g.player.laser = 2;
      g.hazardT = 99;
      for (const x of [470, 560]) {
        g.mines.push({ x, hp: 2, state: 'surface', vy: 0, y: 0, t: 0 });
      }
      bd.spawnEnemy(g, 'bomber');
      g.enemies.at(-1).x = 760;
      g.enemies.at(-1).dropT = 0.4;
    },
    events: [
      { t: 1.35, fn: (bd) => (bd.inputRef.current.diveBuf = 0.15) },
      { t: 3.9, fn: (bd) => (bd.inputRef.current.diveBuf = 0.15) },
    ],
  },
  {
    n: 6,
    name: 'the-grotto',
    seed: 6,
    dur: 6.5,
    setup: (bd, g) => {
      activeWave(g, 2);
      g.enemies = [];
      g.portal = { x: 380, t: 2 };
      g.portalCd = 999;
      g.player.x = 300;
    },
    events: [
      { t: 1.15, fn: (bd) => (bd.inputRef.current.diveBuf = 0.15) },
      {
        t: 2.0,
        fn: (bd, g) => {
          g.chests.push({ x: 560, t: 0, opened: false });
          g.chestT = 99;
        },
      },
      { t: 3.64, fn: (bd) => (bd.inputRef.current.jumpBuf = 0.12) },
    ],
  },
  {
    n: 7,
    name: 'land-ho',
    seed: 7,
    dur: 5,
    setup: (bd, g) => {
      activeWave(g, 4);
      g.bossPending = true;
      g.waveState = 'intro';
      g.waveTimer = 1.4;
      g.coastT = 0.5;
      g.player.laser = 2;
    },
    events: [],
  },
  {
    n: 8,
    name: 'the-duel',
    seed: 8,
    dur: 6,
    setup: (bd, g) => {
      activeWave(g, 4);
      g.coastT = 1;
      g.player.laser = 3;
      g.player.x = 240;
      bd.spawnMonster(g);
      Object.assign(g.boss, { x: 730, entering: false, attackT: 0.6, hp: 48 });
    },
    events: [{ t: 1.95, fn: (bd) => (bd.inputRef.current.diveBuf = 0.15) }],
  },
  {
    n: 9,
    name: 'world-tour',
    // four hard-cut segments, captured separately then concatenated
    segments: [
      {
        seed: 91,
        dur: 1.5,
        setup: (bd, g) => levelIntro(g, 2),
      },
      {
        seed: 92,
        dur: 1.5,
        setup: (bd, g) => rivalReveal(bd, g, 2),
      },
      {
        seed: 93,
        dur: 1.5,
        setup: (bd, g) => levelIntro(g, 3),
      },
      {
        seed: 94,
        dur: 1.5,
        setup: (bd, g) => rivalReveal(bd, g, 3),
      },
    ],
  },
];

/* in-page helpers, injected as source so shots above can call them */
const HELPERS = `
  const WAVES_PER_LEVEL = 4;
  function activeWave(g, waveInLevel) {
    g.wave = (g.level - 1) * (WAVES_PER_LEVEL + 1) + waveInLevel;
    g.waveInLevel = waveInLevel;
    g.waveState = 'active';
    g.spawnQueue = ['scout']; // non-empty + frozen timer: no surprise WAVE CLEAR
    g.spawnTimer = 99;
  }
  function levelIntro(g, level) {
    g.level = level;
    g.wave = (level - 1) * (WAVES_PER_LEVEL + 1);
    g.waveInLevel = 0; // next update opens the level banner
  }
  function rivalReveal(bd, g, level) {
    g.level = level;
    activeWave(g, 4);
    g.coastT = 1;
    bd.spawnMonster(g);
    Object.assign(g.boss, { x: 760, attackT: 99 });
    g.bossPending = true; // keeps the ⚠ NAME ⚠ banner up
    g.waveState = 'intro';
    g.waveTimer = 99;
  }
`;

/* ------------------------------------------------------------------ */
/* Virtual clock + seeded RNG, installed before any page script         */
/* ------------------------------------------------------------------ */
const CLOCK = () => {
  const seed = Number(new URLSearchParams(location.search).get('seed') || 1);
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let now = 0;
  let id = 0;
  const pending = new Map();
  window.requestAnimationFrame = (cb) => (pending.set(++id, cb), id);
  window.cancelAnimationFrame = (i) => pending.delete(i);
  performance.now = () => now;
  window.__step = (ms) => {
    now += ms;
    const batch = [...pending.values()];
    pending.clear();
    for (const cb of batch) cb(now);
  };
};

/* ------------------------------------------------------------------ */
async function startVite() {
  const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((ok, fail) => {
    const onData = (d) => d.toString().includes(`${PORT}`) && ok();
    vite.stdout.on('data', onData);
    vite.stderr.on('data', (d) => process.stderr.write(d));
    vite.on('exit', (c) => fail(new Error(`vite exited ${c}`)));
  });
  return vite;
}

function ffmpegSink(outFile) {
  // canvas 1760×1040 (880×520 @2x) → crop seabed to 16:9 1760×990 → 1920×1080
  const ff = spawn(
    ffmpegPath,
    [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-vf', 'crop=1760:990:0:0,scale=1920:1080:flags=lanczos,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-r', String(FPS),
      outFile,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const done = new Promise((ok, fail) =>
    ff.on('exit', (c) => (c === 0 ? ok() : fail(new Error(`ffmpeg ${c}`)))),
  );
  return {
    write: (buf) =>
      new Promise((ok) => (ff.stdin.write(buf) ? ok() : ff.stdin.once('drain', ok))),
    end: () => (ff.stdin.end(), done),
  };
}

async function captureSegment(browser, seg, sink, tag) {
  const ctx = await browser.newContext({
    viewport: { width: 880, height: 520 },
    deviceScaleFactor: 2,
  });
  await ctx.addInitScript(CLOCK);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error(`[${tag}] pageerror:`, e.message));
  await page.goto(`http://localhost:${PORT}/?seed=${seg.seed}`);
  await page.waitForFunction(() => window.__bd && window.__step, null, { polling: 100, timeout: 20000 });
  await page.waitForTimeout(800); // real time: let sprite data-URIs decode

  const events = (seg.events ?? []).map((e) => ({ t: e.t, src: e.fn.toString() }));
  await page.evaluate(
    ({ helpers, setup }) => {
      window.__bd.inputRef.current.keys.clear();
      window.__bd.start();
      window.__step(16); // let React commit 'playing'
      const bd = window.__bd;
      const g = bd.gameRef.current;
      g.hi = 0;
      new Function('bd', 'g', `${helpers}; (${setup})(bd, g);`)(bd, g);
      window.__events = [];
    },
    { helpers: HELPERS, setup: seg.setup.toString() },
  );
  await page.evaluate(
    ({ helpers, events }) => {
      window.__events = events.map((e) => ({
        t: e.t,
        fn: new Function('bd', 'g', `${helpers}; return (${e.src})(bd, g);`),
      }));
    },
    { helpers: HELPERS, events },
  );

  const frames = Math.round(seg.dur * FPS);
  const sheet = [];
  for (let f = 0; f < frames; f++) {
    const data = await page.evaluate(
      ({ f, fps, sub, wantFrame }) => {
        const t = f / fps;
        const bd = window.__bd;
        for (const e of window.__events) {
          if (!e.done && t >= e.t) {
            e.done = true;
            e.fn(bd, bd.gameRef.current);
          }
        }
        for (let s = 0; s < sub; s++) window.__step(1000 / fps / sub);
        if (!wantFrame) return null;
        return document.querySelector('canvas').toDataURL('image/jpeg', 0.95);
      },
      { f, fps: FPS, sub: SUBSTEPS, wantFrame: !preview || f % 15 === 0 },
    );
    if (!data) continue;
    const buf = Buffer.from(data.split(',')[1], 'base64');
    if (preview) sheet.push(buf);
    else await sink.write(buf);
  }
  await ctx.close();
  return sheet;
}

async function contactSheet(bufs, outFile) {
  const cols = 4;
  const rows = Math.ceil(bufs.length / cols);
  const ff = spawn(
    ffmpegPath,
    [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-',
      '-vf', `scale=440:260,tile=${cols}x${rows}:padding=4`,
      '-frames:v', '1', outFile,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  for (const b of bufs) ff.stdin.write(b);
  ff.stdin.end();
  await new Promise((ok) => ff.on('exit', ok));
}

/* ------------------------------------------------------------------ */
mkdirSync(CLIPS, { recursive: true });
mkdirSync(PREVIEW, { recursive: true });
const vite = await startVite();
const browser = await chromium.launch();
try {
  for (const shot of SHOTS) {
    if (only.length && !only.includes(shot.n)) continue;
    const nn = String(shot.n).padStart(2, '0');
    const segs = shot.segments ?? [shot];
    const out = resolve(CLIPS, `shot${nn}.mp4`);
    console.log(`shot${nn} …`);
    const sink = preview ? null : ffmpegSink(out);
    const all = [];
    for (let i = 0; i < segs.length; i++) {
      all.push(...(await captureSegment(browser, segs[i], sink, `shot${nn}.${i}`)));
    }
    if (preview) {
      const f = resolve(PREVIEW, `shot${nn}.png`);
      await contactSheet(all, f);
      console.log(`preview → ${f}`);
    } else {
      await sink.end();
      console.log(`clip → ${out}`);
    }
  }
} finally {
  await browser.close();
  // shell-spawned vite ignores kill() on Windows; take down the whole tree
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(vite.pid), '/T', '/F'], { stdio: 'ignore' });
  } else vite.kill();
  process.exit(0);
}
