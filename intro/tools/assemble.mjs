/**
 * Assemble intro/intro.mp4 from the AI keyframes/clip and the gameplay clips.
 *
 * Stage 1 normalises every shot to 1920×1080 / 30 fps / yuv420p (plus per-shot
 * camera moves, grade and text). Stage 2 chains them with xfade. All on-screen
 * text is verbatim from BuoyDefender.tsx.
 *
 *   node assemble.mjs
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';

const HERE = dirname(fileURLToPath(import.meta.url));
const INTRO = resolve(HERE, '..');
const SEG = resolve(HERE, 'segments');
const OUT = resolve(INTRO, 'intro.mp4');
const FPS = 30;
const FADE = 0.5;
const FLASH = 0.4; // shot 2 → 3: the game's own white warp flash

const FONT = "C\\:/Windows/Fonts/consolab.ttf"; // stands in for the game's ui-monospace bold
const FONT_LIGHT = "C\\:/Windows/Fonts/consola.ttf";

const ff = (args) => {
  const r = spawnSync(ffmpegPath, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${args.join(' ')}`);
};

/** drawtext with fade-in/out; t0/t1 in seconds within the segment */
const text = (str, { t0, t1, size, y, color = 'white', font = FONT, fade = 0.5 }) => {
  const a = `if(lt(t,${t0}),0,if(lt(t,${t0 + fade}),(t-${t0})/${fade},if(lt(t,${t1 - fade}),1,if(lt(t,${t1}),(${t1}-t)/${fade},0))))`;
  const esc = str.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\u2019");
  return `drawtext=fontfile='${font}':text='${esc}':fontsize=${size}:fontcolor=${color}:x=(w-text_w)/2:y=${y}:alpha='${a}':shadowcolor=black@0.55:shadowx=3:shadowy=3`;
};

/** slow push-in (z0→z1) over d seconds on an already-1920×1080 stream */
const push = (d, z0, z1) =>
  `scale=3840:2160:flags=lanczos,zoompan=z='${z0}+(${z1}-${z0})*on/${Math.round(d * FPS)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=${FPS}`;

/* shared film-look pass for gameplay so the cut from photoreal isn't jarring */
const GAME_LOOK = 'noise=alls=5:allf=t,vignette=PI/5';
const NORM = `scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,fps=${FPS},setsar=1`;

const SHOTS = [
  {
    n: 1,
    dur: 6,
    in: ['-loop', '1', '-t', '6', '-i', resolve(INTRO, 'keyframes/shot01.png')],
    vf: [
      NORM,
      push(6, 1.0, 1.1),
      'noise=alls=4:allf=t',
      text('WORLD TOUR · OFFSHORE WIND PARKS', { t0: 1.2, t1: 5.4, size: 44, y: 'h*0.16', color: '0xFFE066' }),
    ],
  },
  {
    n: 2,
    dur: 5,
    in: ['-i', resolve(INTRO, 'clips/shot02.mp4')],
    vf: [NORM, 'noise=alls=4:allf=t'],
  },
  { n: 3, dur: 6, in: ['-i', resolve(INTRO, 'clips/shot03.mp4')], vf: [push(6, 1.0, 1.06), GAME_LOOK] },
  { n: 4, dur: 5, in: ['-i', resolve(INTRO, 'clips/shot04.mp4')], vf: [GAME_LOOK] },
  { n: 5, dur: 5, in: ['-i', resolve(INTRO, 'clips/shot05.mp4')], vf: [push(5, 1.0, 1.05), GAME_LOOK] },
  {
    n: 6,
    dur: 6.5,
    in: ['-i', resolve(INTRO, 'clips/shot06.mp4')],
    vf: [
      GAME_LOOK,
      text('sailors whisper of whirlpools that lead somewhere wonderful…', {
        t0: 2.6, t1: 6.2, size: 38, y: 'h*0.80', color: '0x7FE3D0', font: FONT_LIGHT,
      }),
    ],
  },
  { n: 7, dur: 5, in: ['-i', resolve(INTRO, 'clips/shot07.mp4')], vf: [push(5, 1.0, 1.07), GAME_LOOK] },
  { n: 8, dur: 6, in: ['-i', resolve(INTRO, 'clips/shot08.mp4')], vf: [GAME_LOOK] },
  { n: 9, dur: 6, in: ['-i', resolve(INTRO, 'clips/shot09.mp4')], vf: [GAME_LOOK] },
  {
    n: 10,
    dur: 5,
    // hold on the last frame of shot 2, pulled back and warmed toward golden hour
    in: ['-loop', '1', '-t', '5', '-i', resolve(SEG, 'shot02-last.png')],
    vf: [
      NORM,
      push(5, 1.05, 1.0),
      'colorbalance=rs=0.06:gs=0.02:bs=-0.05:rm=0.05:bm=-0.03,eq=saturation=1.12:contrast=1.04',
      'noise=alls=4:allf=t',
      'vignette=PI/4',
      text('BUOY DEFENDER', { t0: 0.6, t1: 5.0, size: 124, y: 'h*0.05', fade: 0.7 }),
      text('SET SAIL', { t0: 2.2, t1: 5.0, size: 40, y: 'h*0.05+140', color: '0xFFE066', fade: 0.6 }),
      'fade=t=out:st=4.2:d=0.8',
    ],
  },
];

mkdirSync(SEG, { recursive: true });

/* shot 10 source: final frame of the AI clip */
ff(['-sseof', '-0.1', '-i', resolve(INTRO, 'clips/shot02.mp4'), '-frames:v', '1', '-update', '1', resolve(SEG, 'shot02-last.png')]);

/* stage 1: normalised segments (ONLY=10,3 re-renders just those; others reuse segments/) */
const only = (process.env.ONLY ?? '').split(',').filter(Boolean).map(Number);
for (const s of SHOTS) {
  const out = resolve(SEG, `s${String(s.n).padStart(2, '0')}.mp4`);
  s.file = out;
  if (only.length && !only.includes(s.n)) continue;
  ff([
    ...s.in,
    '-t', String(s.dur),
    '-vf', [...s.vf, 'format=yuv420p'].join(','),
    '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-r', String(FPS),
    out,
  ]);
  s.file = out;
  console.log(`segment ${s.n} ✓`);
}

/* stage 2: xfade chain */
const inputs = SHOTS.flatMap((s) => ['-i', s.file]);
let chain = '';
let prev = '[0:v]';
let acc = SHOTS[0].dur;
for (let i = 1; i < SHOTS.length; i++) {
  const isFlash = SHOTS[i].n === 3;
  const d = isFlash ? FLASH : FADE;
  const offset = (acc - d).toFixed(3);
  const label = i === SHOTS.length - 1 ? '[v]' : `[x${i}]`;
  chain += `${prev}[${i}:v]xfade=transition=${isFlash ? 'fadewhite' : 'fade'}:duration=${d}:offset=${offset}${label};`;
  prev = label;
  acc = acc - d + SHOTS[i].dur;
}
ff([
  ...inputs,
  '-filter_complex', chain.replace(/;$/, ''),
  '-map', '[v]',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', '16M', '-bufsize', '32M', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart', '-r', String(FPS),
  OUT,
]);
console.log(`intro → ${OUT} (${acc.toFixed(2)} s)`);
