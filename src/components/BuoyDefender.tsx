import { useEffect, useRef, useState } from 'react';
import type {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';

/**
 * BUOY DEFENDER — World Tour (v4)
 * Mario Bros. arcade × 1945 shooter, side view. The LIDAR buoy sails through
 * the world's offshore wind parks, level by level. Each level ends at the
 * edge of a coastal port town, where a rival monster buoy is squatting on
 * the concession — and the survey LIDAR swings from vertical to a horizontal
 * scanning beam to fight it.
 *
 * Controls: ← → / A D move · ↑ / W / Space hop · ↓ / S dive · P pause · M mute.
 * The laser auto-fires (skyward in open water, broadside during monster duels).
 * Dive to slip under mines and the monster's skimmer shots. Stomping bounces
 * you; mines can never be stomped. The buoy capsizes when it dies, as any
 * honest floating structure would.
 */

/* ================================================================== */
/* Domain types                                                        */
/* ================================================================== */

type Screen = 'start' | 'playing' | 'paused' | 'over';
type GameRealm = 'sea' | 'grotto';
type WarpDirection = 'in' | 'out';
type EnemyKind = 'scout' | 'darter' | 'jetski' | 'gunner' | 'bomber' | 'patrol';
type EnemyState = 'cruise' | 'dive' | 'climb' | 'enter' | 'hold' | 'leave';
type MonsterKey = 'm1' | 'm2' | 'm3';
type SpriteKey = 'buoy' | 'vessel' | 'tug' | 'drone' | MonsterKey;

interface EnemyDef {
  readonly hp: number;
  readonly score: number;
  readonly cost: number;
  readonly r: number;
  readonly surface: boolean;
  readonly stompDmg: number;
}

interface Theme {
  readonly name: string;
  readonly skyTop: string;
  readonly skyMid: string;
  readonly horizon: string;
  readonly horizonGlow: string;
  readonly sun: string;
  readonly sunCore: string;
  readonly seaTop: string;
  readonly seaMid: string;
  readonly seaDeep: string;
  readonly farT: string;
  readonly nearT: string;
  readonly nearTAccent: string;
  readonly blade: string;
  readonly cloud: string;
  readonly crest: string;
}

interface MonsterDef {
  readonly key: MonsterKey;
  readonly name: string;
  readonly w: number;
  readonly hitH: number;
  readonly r: number;
  readonly hp: number;
}

interface Player {
  x: number;
  y: number;
  vy: number;
  vx: number;
  airborne: boolean;
  coyote: number;
  /** remaining mid-air jumps; refreshed on landing and on every stomp */
  airJumps: number;
  dive: number;
  diveCd: number;
  depth: number;
  hp: number;
  laser: number;
  fireCd: number;
  rapid: number;
  shield: number;
  invuln: number;
  /** ballistic missile ammunition */
  missiles: number;
  scanT: number;
  wakeT: number;
}

/** Player-launched ballistic missile: a gravity arc that detonates with splash damage. */
interface Missile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  dead?: boolean;
}

interface Enemy {
  kind: EnemyKind;
  surface: boolean;
  stompDmg: number;
  hp: number;
  maxHp: number;
  r: number;
  score: number;
  x: number;
  y: number;
  t: number;
  phase: number;
  fireT: number;
  dropT: number;
  vx: number;
  vy: number;
  baseY: number;
  holdX: number;
  holdT: number;
  state: EnemyState;
}

interface Monster {
  key: MonsterKey;
  name: string;
  w: number;
  hitH: number;
  r: number;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  cy: number;
  t: number;
  attackT: number;
  pattern: number;
  entering: boolean;
  flash: number;
}

interface Bolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  w: number;
  hit?: boolean;
}
interface EnemyBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grav: boolean;
  skim?: boolean;
  dead?: boolean;
}
interface Mine {
  x: number;
  y: number;
  vy: number;
  hp: number;
  state: 'air' | 'surface';
  t: number;
  dead?: boolean;
}
interface Powerup {
  kind: PowerupKind;
  x: number;
  y: number;
  vy: number;
  floating: boolean;
  t: number;
  taken?: boolean;
}
interface Cell {
  x: number;
  yOff: number;
  surface: boolean;
  t: number;
  value: number;
  taken?: boolean;
}

/** Whirlpool warp portal: dive into it to reach the grotto. */
interface Portal {
  x: number;
  t: number;
}

/** Floating treasure chest in the grotto; stomp to burst it open. */
interface Chest {
  x: number;
  t: number;
  opened: boolean;
}
interface Fish {
  x: number;
  y: number;
  vx: number;
  s: number;
  ph: number;
}
interface Cloud {
  x: number;
  y: number;
  w: number;
  depth: number;
}
interface TurbineInstance {
  x: number;
  s: number;
  a: number;
  spin: number;
}
interface Substation {
  x: number;
  s: number;
}

interface ParticleBase {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}
interface SparkParticle extends ParticleBase {
  type: 'spark';
  size: number;
}
interface DropParticle extends ParticleBase {
  type: 'drop';
  size: number;
}
interface FoamParticle extends ParticleBase {
  type: 'foam';
  size: number;
}
interface BubbleParticle extends ParticleBase {
  type: 'bub';
  size: number;
}
interface SplatParticle extends ParticleBase {
  type: 'splat';
  r: number;
  vr: number;
}
interface TextParticle extends ParticleBase {
  type: 'text';
  str: string;
  size: number;
}
type Particle =
  | SparkParticle
  | DropParticle
  | FoamParticle
  | BubbleParticle
  | SplatParticle
  | TextParticle;

interface Game {
  t: number;
  over: boolean;
  deathT: number;
  paused: boolean;
  score: number;
  hi: number;
  checkpoint: number;
  checkpointScore: number;
  level: number;
  wave: number;
  waveInLevel: number;
  waveState: 'intro' | 'active';
  waveTimer: number;
  spawnQueue: EnemyKind[];
  spawnTimer: number;
  bossPending: boolean;
  boss: Monster | null;
  coastT: number;
  player: Player;
  bolts: Bolt[];
  enemyBullets: EnemyBullet[];
  enemies: Enemy[];
  mines: Mine[];
  powerups: Powerup[];
  cells: Cell[];
  particles: Particle[];
  nearTurbines: TurbineInstance[];
  farTurbines: TurbineInstance[];
  fish: Fish[];
  clouds: Cloud[];
  cellT: number;
  hazardT: number;
  shake: number;
  dist: number;
  substations: Substation[];
  combo: number;
  comboKills: number;
  comboT: number;
  hurtFlash: number;
  realm: GameRealm;
  grottoT: number;
  warpT: number;
  warpDir: WarpDirection;
  portal: Portal | null;
  portalCd: number;
  chests: Chest[];
  chestT: number;
  missiles: Missile[];
}

interface AudioEngine {
  ensure(): void;
  setMuted(muted: boolean): void;
  shoot(): void;
  hit(): void;
  explode(): void;
  splash(): void;
  power(): void;
  hurt(): void;
  bossWarn(): void;
  jump(): void;
  dive(): void;
  stomp(): void;
  ding(): void;
  levelClear(): void;
  warp(): void;
  sparkle(): void;
  doubleJump(): void;
  launch(): void;
  boom(): void;
}

interface SpriteEntry {
  readonly src: string;
  img: HTMLImageElement | null;
  ready: boolean;
}

interface InputState {
  keys: Set<string>;
  pointerX: number | null;
  jumpBuf: number;
  diveBuf: number;
  missileBuf: number;
}

interface HudState {
  score: number;
  hi: number;
  level: number;
  waveInLevel: number;
  hp: number;
  laser: number;
  rapid: number;
  shield: number;
  diveCd: number;
  combo: number;
  comboT: number;
  missiles: number;
}

interface PersistedSave {
  hi: number;
  checkpoint: number;
  checkpointScore: number;
}

/** Claude.ai artifact key-value storage, present only in that runtime. */
interface ArtifactStorage {
  get(
    key: string,
    shared?: boolean,
  ): Promise<{ key: string; value: string; shared: boolean } | null>;
  set(key: string, value: string, shared?: boolean): Promise<unknown>;
}

declare global {
  interface Window {
    storage?: ArtifactStorage;
    webkitAudioContext?: typeof AudioContext;
  }
}

const W = 880;
const H = 520;
const SEA_Y = 380; // mean waterline
const SCROLL = 120; // world scroll speed (the buoy's cruise speed)
const GRAVITY = 1150; // hop physics
const MORTAR_G = 420; // lobbed shells fall slower, arcade style
const WAVES_PER_LEVEL = 4;
const DIVE_TIME = 0.8;
const DIVE_DEPTH = 46;
const DIVE_CD = 2.4;
const MISSILE = {
  START: 2, // rack size at launch
  MAX: 5,
  VX: 255, // forward launch speed
  VY: -345, // upward launch impulse
  G: 640, // ballistic gravity
  DIRECT: 6, // damage on direct hit
  AOE_R: 78, // blast radius
  AOE_DMG: 4, // damage to everything caught in the blast
} as const;

const GROTTO_TIME = 12; // seconds of wonder per visit
const WARP_TIME = 1.1; // full transition length
const WARP_MID = 0.55; // realm switches behind the flash

/* The secret realm: a bioluminescent sea cave under the park */
const GROTTO_THEME: Theme = {
  name: 'THE GROTTO',
  skyTop: '#04222E',
  skyMid: '#0A4C52',
  horizon: '#12655E',
  horizonGlow: '#1C8C7A',
  sun: '120, 240, 210',
  sunCore: '#BFFFEF',
  seaTop: '#0F5E58',
  seaMid: '#0A3E44',
  seaDeep: '#041E28',
  farT: '#0F5E58',
  nearT: '#BFFFEF',
  nearTAccent: '#FFD23F',
  blade: '#BFFFEF',
  cloud: '150, 240, 220',
  crest: '170, 255, 235',
};

const BUOY_SRC =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJ0AAACgCAYAAAAWwm6lAABl1UlEQVR42u2dd5hcV333P+fce6fvlO1Vq1XvsiVXbFywQydAiJ3Qa+g4JLQAIZKAvAmkYgIEEggQ4oBkSgyuGNtykazee9nVFm3f2dnpc+895/3jzuyuZNmWXMAWOs8zu7Ozc9s53/PrBV68Q5R/VwNNXBgvmiHPk+cQF5byAugujAvjAugujAuguzB+j0WOC6A7f4e+ALoL47dJ3eqAWS9UincBdOcn6GqBORco3YXx2x6BC6C7MH5ro7GxkYaGhtB5ATqttVi7dq1xYVlfmGPVqlUAXH/99fqqq64KPwOFQgC+5/s+zXMSGITQgCuEQGt9YZVfoGP27NluLpeLPUMidBmwGSj9rimdAPi3f/u39n/7t397tdZalj+74H56AQ6ttRONRqueAVdy8XzZdc+n5ntWoFu7dq0EiMfjL3/rW9/6yzvvvPMz3rPpC6B7AY3Vq1drgGAwWIpEIuFIJHIunKyyliWg8XcOuptuukkD5HK5Y7FYTC5duvR97e3tcSmlWrVq1QVl5IWmtgYCxUQiETx58uRZy2erVq0SABdffLG9cuXKhuky4u8EdKtXrwZg586dx/r6+gbq6uraP/WpT71Ea83ixYsvULsX2GhoaChVVVX5Xdf1nyvFuuKKK5xLLrkk8TvXXlevXq2FEHzzm98czGQy+wKBgLFgwYIbhBCTVPDCeOGM7du325Zl+ffs2VN1rscmEol0PB6vBVizZo2abrnQWkshxG8HdEIIlFICKIyOjh4AaG1tfbnWOiiEUBeW+YU1Hn74Ycfn8+lwOBwpA+as5cGWlpbh+vr6mmlKiFi7dq0hpdRCCKW15rLLLov+NrRXXfnu8PDwLqUULS0t8770pS9dWeb9F+S6F8CoUKFt27a5lmXppqamWBlQZ02e9u3bl4xGIlV333139dq1aw0hhL755ptdrbVx9913/9G99977q9e85jV/UAbzOdt5V61aJc/mILFq1Sp58803V0j3nuTYWD4SifiuvPLKP5gu871Q1+JFZOoQz9YiIL0lVVpr3djYGD0HwGqttfjmN7+Zs/x+eemllzaUwRb4/ve/f/Phw4cfmTlz5v/m8/kH7rjjjju01uJcuFyZNevpLPtsDjIArr322tpjx44d1FrrvXv3Pr5y5cpQeYeJ3xGYqoHm84liaa1lmb2d65xOgvbee+/97q9+9as3nwtF2rp1qyWlZO3atau++tWvvunWW2991f79+x/WWuvjx4+Pfuc733nFdIp6llqxnLaRAl/+8pdf/7QHffazn617xSteMbOyEwFj69at/6e11sPDw7mvfvWrVz4TUvs8g06uWrXKfO1rXxtqamqaobWWK1eutF7oYHvjG9/Y2tjYWDedXWqtZfklzpZaAtxzzz3/8ctf/vKjAE9nJD79/N/73vf+ecOGDSczmUxRa623bt1611ve8pZZ57LOFcWj8vd//dd/vWHz5s2Pf/e73/3bp7wRgO985zsfPHr06PDPf/7z91Um4r777vuS1lorpfQ999zzN5XJeQGArvJZFJhRfr+g/HveCxFoFXn4He94x+xNmzYdPXHixInHH3/8X7/2ta+9HIicBkCj/H3xdOt21113/fv//d//feGpgFKmQpP/++d//ucbd+3a9csdO3YUBgcHdTKZdH/5y1/+HVB1NuCdft4KNfzYxz62aOvWrf/d39+vH3jggVufTo8QWmvx9re/vWbjxo1rs9msvueee/4VMH/605++plQqaa213r1792OA8Vyo0s8EdJEItcEgrdM/a2xsrPvkJz/5sXXr1n3y61//+tfWrVv3ybe//e1vmVoYxKpVL5wIGyEE73//+0O/+MUv3n306NHtWmudz+f1sWPHtt1zzz1f+sd//MermRaq9FQArIDo3nvvvfXXv/71P54JdKeD7XOf+9xljz322P/09/cXdXncf//9w9/97nffPJ3iniN1C91+++2f6OvrO6m11vfee++as2XNlW/477///m+WQfa/73jHO17e09MzqLXWg4ODEx//+MdX/JZY7HR/b+V3uEztJqnGe9/73jldXV1JPW1s3br1FwDGNN1JvDBVjNAPfvCDtx84cGBz5d6Hh4dze/fuffiuu+76/JdXrVrBtECNSuRPmT2Kiux97733/uPGjRv/Y/q6nB4l9IEPfGDR+vXrv9nf35+qXKtQKOgdO3Zsu/32238FyIrGeTZyaOX9V77yleu3bt36oNZaj42N6XXr1v3FNNYvzopUljUieffdd/+94zh6x44dRzY//ni/1lo5jqPvvvvuTz2foFu1apU8A2kXAFdeGbr4mmvC1197LYGKXHLLLbfMHR0dHdJaO67rFrXWzoEDB35WsRJdvTSWeNnLwg0vNM22bKKo/Fl12223/dn+/fu3uK47uXlO9vWNb9++/d477rjjI5/4xCcWnU5p9u7d6wPEAw888MXt27f/uAzEU+bvxhtvnHHnnXeu6erq6i+fVmmt9dDQUOaXv/zlF6699to59913333f/va3FzydSWy6xr1s2bL6O++88+96e3sntNZ6ZGRk/Fvf+tafTcPGM9NAfvGLX/y1bds6mUzqrq4uWymld+/eff80FvtcLKQoC7enA60KLxS7QqV8P/9J/b0bHqpPvve98WWVS99yyy1zR0ZGBrR2lOuWbK1dd+/evT8D+NSn2pofvK/2ga0b6jr/9Z9ib/IWmxdSjKDQWk8HX/QHP/jBBw8cOLCtItJURnd39/C2bdt+9qMf/ehd73nPe9qns9+HHnroc9u3b79HCIFhTD5e9Kc//enHDh48eGzaaWyttT548ODef/iHf3hNWQ7z33///b/+n//5nxufgpicQjVvvfXW1+zatWt75aQnTpzo/+pXv/rGaZYP8UwnQwD8+Mc//tj4+Hg+lUqpEydOqGPHjuU+9alPzV21apV8FoZiUQb36fKh/OY3v7ny05/+9J81NTW9D1gohKiAzv/4Iw2P9R6r1x//eGxF5bk+8pGPzOvv789Nn9Rdu3bcDfC3f9u04NDu+onCeJO+7b9qPl2W8V6IganiNMoX++EPf/jRgwcP7iwWi6eAz3Vd3dnZ2bd+/YM/+Nd//de3ALH77rvvo9u3b98EhIDA//zP//zp3r17tyilKocVtdZ6fHxcr1+//odLly5tnQ6QRx999Cfr169/75lAN526veQlL2m+9957vz48PDy5Iw4dOnTo7//+718y3dT2rHchwDe+8Y0/HxkZ0cVi0e3q6tJf+cpXPly+iHmuE3sGn574wQ9+sPDOO+/8xD333POLH//4tv/5/Oc/f9Nll70yWqGmFdA9+kD9puMH692Pfzy2Qq/F0BrzppsWVf/f//3073Zs+3H/kUPfV48+etevv/3tr79Fa8wPf7gu8tB9NXfv31GXefufhi72KPkLN2y/IodVHjgajVb/+Mc//vihQ4cOTAOfnU6ndV9fn+7q6tL333//7ttuu23D5s2bMw899NBj999//2Pd3d2TGK2w066urqH//d//fX9lQitrAfDAAw9860yKyHQQ3XrrrW/Yu3fvnvJ5Ha213rZt26Y3velNi89F2z1rq/mll15a85vf/GYolUpprbXavHnz4U996lOXVG7sqexKFe3pNKCZ73vf+xbfc889n9y7d+/De/bsyWzatOnR22677Y/hFEokKhooIG77fs2a7Y/X5d791sii06/zwF3c1t/p0+9+N6f871c/i//97q21I42NXrCifnF4LcRpVKP6xz/+8SeOHDlyWGutHcfRnZ2dpYGBAVcppXO5nB4YGNBjY2N6eHhYb9myRff29rq2bauJiYnili1bbr/lllvmVtarooxUiMY999yz6uGHH76jArrpItaMGTOa7r333m+NjIxUyGZJa603btx4x8qVK2ufU8BNiQyCV77ylf69e/c+NDo6qnt7e53KzvnGN77xJ9N3zlNpOUBgzZo1l9/1q1/91Z49ex4eGRnRyWRS7969+5HbbrvtD6fLKKebBypy2Cc+UXPpjk319v/dXve1H32v7o++++/1b/v+fzS+7b/+c+bb7/ll65Y922fqH3x3xt+u/d+2P/mvb9e9/b++XfunWx6p375/R93o0qXB1mkAftG4yqZTvqamptqf/exnnzp+/PhhrbVOpVJ6165dTl9fn0omk7pYLLqO47jpdFp1dna6/f396t5779376U9/+g/K9szTz29qrY2HHnroPZs3b95xumz99a9//U2HDx8+MI26uel0Wt91111fr5h1nhdffAU4jz/++L9qrXVfX5/T3d3taq11MpksrV279vMVI2DFdjPd6v3hD3948V133fXF/fv3PzI6OprRWmvbtvXevXsf/M53vvPayrHT7EPiidTS+87b3hbrWP/run1dBxv0ri117p5tdXrf9kR+z9bIxJ5tUXvfjqjes60qt297NL1nW527e2udOtlZr++/q/bBhgbC5bV70cUEnm7xf/WrX9149913f27Xrl1dQ0NDOp/Pu/39/bqrq0v39/frfD4/JcwVi87o6Gjh2LFjR7ds2fKTX/ziF3+xZs2ay2+88cbJvIpf/epX1+zcufNoBZg33XRT429+85t/Hx8ft6dTt6GhIfv222//NCCklGcFOPEMH9gQQri33377e1//+tf/p2maur+/XxSLRTVz5kxp2zbr16//2X333XfrP/zDP6yffr0f/vCHH37Zy172Ny0tLfUAtm2zf//++9evX3/rn//5n/8K0OVQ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';
const VESSEL_SRC =
  'data:image/png;base64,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';
const TUG_SRC =
  'data:image/png;base64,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';
const DRONE_SRC =
  'data:image/png;base64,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';
const M1_SRC =
  'data:image/png;base64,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';
const M2_SRC =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFoAAABRCAMAAABlsUHzAAABCGlDQ1BJQ0MgUHJvZmlsZQAAeJxjYGA8wQAELAYMDLl5JUVB7k4KEZFRCuwPGBiBEAwSk4sLGHADoKpv1yBqL+viUYcLcKakFicD6Q9ArFIEtBxopAiQLZIOYWuA2EkQtg2IXV5SUAJkB4DYRSFBzkB2CpCtkY7ETkJiJxcUgdT3ANk2uTmlyQh3M/Ck5oUGA2kOIJZhKGYIYnBncAL5H6IkfxEDg8VXBgbmCQixpJkMDNtbGRgkbiHEVBYwMPC3MDBsO48QQ4RJQWJRIliIBYiZ0tIYGD4tZ2DgjWRgEL7AwMAVDQsIHG5TALvNnSEfCNMZchhSgSKeDHkMyQx6QJYRgwGDIYMZAKbWPz9HbOBQAAACWFBMVEUAAACmqbK1li2siQ+piSy3lRTHpy6vtLlnZ3OxuMVYWW2Rdy6WdwtRRjGJaAeJiIw3NTCtmE5JSExnaoQrKSqcpa9XVVPGpxd2Vga8oi3QtC9pVzF1dHNydYeXm6eVlZSId09sSAYxJxJNNwlwZ1DGqUpFOy5dYneYh062pFB2ZDGtp5CbgzC1pm5lWkvCmxfDnC6MhnDStk7Ix8uFbC5XRRHMtmqDWQnKxrGXlXeiewsnGwnUxpK4wcqomWnGuZGjjEnX1s+8ohainJOcghAbHSI6O0SsrcIZGRj39/tEKwDNsRlhXm17YhGCe3Q7MhNaVDgdISd7dVbX1La1s5SBbESkfifv47Po5+3Lq2Tk2rJhTCzqzGgOBQJkPAC9wKvAvcbRwXjk05bt6Ng/QDp9gYyBfomZlVDBn0DDvbDXxFn12lvi3chPTmWMjqOfoo+gnqW/s3Df4ejguDHitWnw1mv/6nUeIB8iHSQ/QERBPEBYUh5eYF1eY4B7cDiNXyGfsLegjWy+sE3a3eTlvlnhw0cAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADixeq8AAAAlnRSTlMA/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAADYUFhTAAAOKklEQVR42q2Zh3/aWLbHR11CQs1YNIEECCyKMMXggo1rHDuJHacnk+z0sjPztvd9vez/vb9zBU5mP5/EnvfewRKyEF+d+zvn3Ht1+eijn2y5HP5yeHdd+6P/H7sDYM627dypq1iB5auc5eX+b8gzxgT19PTUdT1Vzfgv1WCsVDgl8P+X8NRNd2mZjLqiqmplRb07rviqalkKxwWq+1Phj9BsZl5GJVupwFbY4YPMOODOx6qlKmNO4Sz19KeRbTcD6JpaqajErKzB40wms/ILdcVVX/rj83MNciuconDVinvnJyRBZsGk5q+srK2pEAOGEysravXQ/+35y5eW/y+cxu1BFev27FyGmo+2Z9bUtRXGhCLsAK57Yy44h419uA3TPuO+cc9uiT5VF/oyhStEhuNrGVIE20tfOR8fvjxXAtUac5yicZzv3jLbkGBp8yvQYgW0NTI6p6It1n/7h+fVIFCQ3T7iCPaY829XPbaKqDHa2kqqx8qaSifgtLrmapw1HquB5XmcZVWA5jRNC9ZulYOnGZX8JL8Jm1ljfpMcGdr/1vcrOQ+5p3Lcsf9roBWE0/JuIfedDMs3BmW8zL9m1ioL/3HT8zXLR75btuqpLAE5CuatJDmlsmMegrZGnoObWd5GrWo+x6FGVddWueGxZX1Gmijj6i1qHvkBTdNAomjUpRAMnPnF2KpqVVe1Pdfu+5YVPFCWktyYJTnPX6HOYknLsEpHfrBEz7jnD3x0Hgii7VrDAF2gyjG4surf5LYN1x4sgKll0N3RLTzavnnpBuPDQ+74Eme9fnTZ9a3vuCrgXHCDJDmX6UERQ0fEbkI6MKznqYiaS05b3QAh9IfB8bF1yS2s4t7gdAXp+4AhH2RY36eq/q+ZW8Covuf5/T6dvYQew8uon1WJTRcE6ofc/tNfVNLDJVe/sSzmTGBZHgYrm8aYum23on6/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';
const M3_SRC =
  'data:image/png;base64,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';

/* Sprite registry: decoded once, shared by every draw call */
const SPRITES: Record<SpriteKey, SpriteEntry> = {
  buoy: { src: BUOY_SRC, img: null, ready: false },
  vessel: { src: VESSEL_SRC, img: null, ready: false },
  tug: { src: TUG_SRC, img: null, ready: false },
  drone: { src: DRONE_SRC, img: null, ready: false },
  m1: { src: M1_SRC, img: null, ready: false },
  m2: { src: M2_SRC, img: null, ready: false },
  m3: { src: M3_SRC, img: null, ready: false },
};

function loadSprites(): void {
  for (const key of Object.keys(SPRITES) as SpriteKey[]) {
    const entry = SPRITES[key];
    if (entry.img) continue;
    const img = new Image();
    img.onload = () => {
      entry.ready = true;
    };
    img.src = entry.src;
    entry.img = img;
  }
}

const PLAYER = {
  W: 86,
  H: 88,
  SPEED: 300,
  MAX_HP: 6,
  TIP_OFFSET: 72,
  HIT_R: 26,
  JUMP_V: -480,
  STOMP_BOUNCE: -340,
  AIR_JUMPS: 1,
  DOUBLE_JUMP_V: -430,
  X_MIN: 60,
  X_MAX: W - 120,
};

const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = {
  scout: { hp: 1, score: 10, cost: 1, r: 16, surface: false, stompDmg: 1 },
  darter: { hp: 1, score: 15, cost: 2, r: 14, surface: false, stompDmg: 1 },
  jetski: { hp: 1, score: 20, cost: 2, r: 18, surface: true, stompDmg: 1 },
  gunner: { hp: 3, score: 30, cost: 3, r: 20, surface: false, stompDmg: 2 },
  bomber: { hp: 4, score: 40, cost: 4, r: 24, surface: false, stompDmg: 2 },
  patrol: { hp: 4, score: 40, cost: 4, r: 30, surface: true, stompDmg: 2 },
};

const POWERUP_KINDS = [
  'laser',
  'rapid',
  'shield',
  'repair',
  'missile',
] as const;
type PowerupKind = (typeof POWERUP_KINDS)[number];

/* Each level is a different corner of the world's offshore wind build-out.
   Palettes are deliberately vivid — bright daylight wind-park postcards. */
const THEMES: readonly Theme[] = [
  {
    name: 'NORTH SEA',
    skyTop: '#2E86D8',
    skyMid: '#63B8F0',
    horizon: '#BFE8FF',
    horizonGlow: '#FFF3D0',
    sun: '255, 244, 200',
    sunCore: '#FFFFFF',
    seaTop: '#2FA6D8',
    seaMid: '#1E7BB8',
    seaDeep: '#0C3C6E',
    farT: '#4A93C8',
    nearT: '#E9F4FF',
    nearTAccent: '#F2D22E',
    blade: '#FFFFFF',
    cloud: '255, 255, 255',
    crest: '230, 250, 255',
  },
  {
    name: 'BALTIC SEA',
    skyTop: '#1FB6C4',
    skyMid: '#5FD9DA',
    horizon: '#C6F5EE',
    horizonGlow: '#FFFAD8',
    sun: '255, 250, 210',
    sunCore: '#FFFFFF',
    seaTop: '#20B39C',
    seaMid: '#13897E',
    seaDeep: '#0A4A50',
    farT: '#3FBDB2',
    nearT: '#EBFBF6',
    nearTAccent: '#FF8C42',
    blade: '#FFFFFF',
    cloud: '255, 255, 255',
    crest: '220, 255, 248',
  },
  {
    name: 'EAST CHINA SEA',
    skyTop: '#7A3FC8',
    skyMid: '#C86AC0',
    horizon: '#FFB27A',
    horizonGlow: '#FFE08A',
    sun: '255, 210, 150',
    sunCore: '#FFF0C0',
    seaTop: '#B84E9E',
    seaMid: '#7E3A86',
    seaDeep: '#2E1A52',
    farT: '#9A5AB0',
    nearT: '#FFE4F0',
    nearTAccent: '#FFE066',
    blade: '#FFF0FA',
    cloud: '255, 224, 235',
    crest: '255, 224, 245',
  },
];

/* Rival metocean buoys squatting on the concession. End-of-level monsters. */
const MONSTERS: readonly MonsterDef[] = [
  { key: 'm1', name: 'THE SQUATTER', w: 120, hitH: 40, r: 46, hp: 80 },
  { key: 'm2', name: 'GOLIATH-056', w: 96, hitH: 64, r: 52, hp: 110 },
  { key: 'm3', name: 'DREADNOUGHT', w: 190, hitH: 66, r: 68, hp: 150 },
];

/* ------------------------------------------------------------------ */
/* Audio                                                                */
/* ------------------------------------------------------------------ */
function createAudio(): AudioEngine {
  const state: {
    ctx: AudioContext | null;
    muted: boolean;
    bus: GainNode | null;
  } = {
    ctx: null,
    muted: false,
    bus: null,
  };

  /* single master bus: gain + compressor so stacked SFX never clip */
  const bus = (ctx: AudioContext): GainNode => {
    if (!state.bus) {
      const gain = ctx.createGain();
      gain.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      gain.connect(comp);
      comp.connect(ctx.destination);
      state.bus = gain;
    }
    return state.bus;
  };

  const ensure = (): void => {
    if (!state.ctx) {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (AC) state.ctx = new AC();
    }
    if (state.ctx && state.ctx.state === 'suspended') state.ctx.resume();
  };

  const tone = (
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ): void => {
    if (state.muted || !state.ctx) return;
    const ctx = state.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(f1, 1),
      ctx.currentTime + dur,
    );
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain).connect(bus(ctx));
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  };

  const noise = (dur: number, vol: number, hp: boolean): void => {
    if (state.muted || !state.ctx) return;
    const ctx = state.ctx;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = hp ? 'highpass' : 'lowpass';
    filter.frequency.value = hp ? 1200 : 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(filter).connect(gain).connect(bus(ctx));
    src.start();
  };

  return {
    ensure,
    setMuted: (m: boolean) => {
      state.muted = m;
    },
    shoot: () => tone(840, 480, 0.06, 'square', 0.014),
    hit: () => tone(300, 170, 0.07, 'sawtooth', 0.03),
    explode: () => {
      noise(0.3, 0.1, false);
      tone(150, 40, 0.3, 'sawtooth', 0.05);
    },
    splash: () => noise(0.25, 0.05, true),
    power: () => {
      tone(420, 840, 0.16, 'triangle', 0.06);
      tone(630, 1260, 0.16, 'triangle', 0.03);
    },
    hurt: () => tone(220, 80, 0.28, 'square', 0.07),
    bossWarn: () => {
      tone(110, 65, 0.6, 'sawtooth', 0.07);
      tone(220, 130, 0.6, 'sawtooth', 0.04);
    },
    jump: () => tone(320, 620, 0.12, 'triangle', 0.04),
    dive: () => {
      tone(540, 180, 0.22, 'sine', 0.05);
      noise(0.18, 0.04, true);
    },
    stomp: () => {
      tone(520, 180, 0.12, 'square', 0.06);
      noise(0.1, 0.05, false);
    },
    ding: () => tone(1175, 1568, 0.09, 'triangle', 0.045),
    levelClear: () => {
      tone(523, 784, 0.16, 'triangle', 0.06);
      tone(784, 1046, 0.2, 'triangle', 0.05);
    },
    warp: () => {
      tone(900, 140, 0.55, 'sine', 0.06);
      tone(450, 70, 0.55, 'sine', 0.03);
      noise(0.4, 0.04, true);
    },
    doubleJump: () => tone(520, 940, 0.11, 'triangle', 0.045),
    launch: () => {
      noise(0.22, 0.06, true);
      tone(340, 90, 0.3, 'sawtooth', 0.04);
    },
    boom: () => {
      noise(0.42, 0.14, false);
      tone(120, 30, 0.45, 'sawtooth', 0.08);
      tone(60, 24, 0.5, 'sine', 0.06);
    },
    sparkle: () => {
      tone(1568, 2350, 0.09, 'triangle', 0.045);
      tone(2093, 2637, 0.07, 'triangle', 0.025);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Water surface                                                        */
/* ------------------------------------------------------------------ */
function waterY(g: Game, x: number): number {
  return (
    SEA_Y +
    Math.sin(x * 0.011 + g.t * 1.3) * 9 +
    Math.sin(x * 0.027 + g.t * 0.8) * 5
  );
}

function waterSlope(g: Game, x: number): number {
  return (waterY(g, x + 16) - waterY(g, x - 16)) / 32;
}

/* ------------------------------------------------------------------ */
/* Game state                                                           */
/* ------------------------------------------------------------------ */
function makeGame(hi: number, startLevel = 1, startScore = 0): Game {
  const g: Game = {
    t: 0,
    over: false,
    deathT: 0,
    paused: false,
    score: startScore,
    hi,
    checkpoint: startLevel,
    checkpointScore: startScore,
    level: startLevel,
    wave: (startLevel - 1) * (WAVES_PER_LEVEL + 1),
    waveInLevel: 0,
    waveState: 'intro',
    waveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    bossPending: false,
    boss: null,
    coastT: 0,
    player: {
      x: 220,
      y: SEA_Y,
      vy: 0,
      vx: 0,
      airborne: false,
      coyote: 0,
      dive: 0,
      airJumps: PLAYER.AIR_JUMPS,
      missiles: MISSILE.START,
      diveCd: 0,
      depth: 0,
      hp: PLAYER.MAX_HP,
      laser: 1,
      fireCd: 0,
      rapid: 0,
      shield: 0,
      invuln: 0,
      scanT: 0,
      wakeT: 0,
    },
    bolts: [],
    enemyBullets: [],
    enemies: [],
    mines: [],
    powerups: [],
    cells: [],
    particles: [],
    nearTurbines: [],
    farTurbines: [],
    fish: Array.from({ length: 9 }, () => ({
      x: Math.random() * W,
      y: SEA_Y + 32 + Math.random() * (H - SEA_Y - 70),
      vx: -(22 + Math.random() * 48),
      s: 0.6 + Math.random() * 0.9,
      ph: Math.random() * Math.PI * 2,
    })),
    clouds: Array.from({ length: 6 }, (_, i) => ({
      x: Math.random() * W,
      y: 40 + Math.random() * 160,
      w: 70 + Math.random() * 120,
      depth: 0.3 + (i % 3) * 0.12,
    })),
    cellT: 3,
    hazardT: 7,
    shake: 0,
    dist: 0,
    combo: 1,
    comboKills: 0,
    comboT: 0,
    hurtFlash: 0,
    realm: 'sea',
    grottoT: 0,
    warpT: 0,
    warpDir: 'in',
    portal: null,
    portalCd: 55 + Math.random() * 35,
    chests: [],
    chestT: 0,
    missiles: [],
    substations: [
      { x: 560, s: 0.85 },
      { x: 1500, s: 1.05 },
    ],
  };
  for (let x = 100; x < W + 400; x += 380 + Math.random() * 220) {
    g.nearTurbines.push({
      x,
      s: 0.8 + Math.random() * 0.4,
      a: Math.random() * 6,
      spin: 0.9 + Math.random() * 0.6,
    });
  }
  for (let x = 0; x < W + 200; x += 130 + Math.random() * 90) {
    g.farTurbines.push({
      x,
      s: 0.22 + Math.random() * 0.1,
      a: Math.random() * 6,
      spin: 0.5 + Math.random() * 0.4,
    });
  }
  return g;
}

function themeOf(g: Game): Theme {
  return THEMES[(g.level - 1) % THEMES.length];
}

function monsterOf(g: Game): MonsterDef {
  return MONSTERS[(g.level - 1) % MONSTERS.length];
}

function buildQueue(wave: number): EnemyKind[] {
  let budget = 8 + wave * 4;
  const queue: EnemyKind[] = [];
  const pool: EnemyKind[] = ['scout'];
  if (wave >= 2) pool.push('jetski', 'darter');
  if (wave >= 3) pool.push('gunner');
  if (wave >= 4) pool.push('bomber', 'patrol');
  while (budget > 0) {
    const kind = pool[Math.floor(Math.random() * pool.length)];
    const cost = ENEMY_DEFS[kind].cost;
    if (cost > budget && kind !== 'scout') continue;
    queue.push(kind);
    budget -= cost;
  }
  return queue;
}

function spawnEnemy(g: Game, kind: EnemyKind): void {
  const def = ENEMY_DEFS[kind];
  const e: Enemy = {
    kind,
    surface: def.surface,
    stompDmg: def.stompDmg,
    hp: def.hp + Math.floor(g.wave / 6),
    maxHp: def.hp,
    r: def.r,
    score: def.score,
    x: W + 60,
    y: 0,
    t: 0,
    phase: Math.random() * Math.PI * 2,
    fireT: 1.2 + Math.random(),
    dropT: 1.4 + Math.random(),
    vx: 0,
    vy: 0,
    baseY: 0,
    holdX: 0,
    holdT: 0,
    state: 'cruise',
  };
  if (kind === 'scout') {
    e.baseY = 80 + Math.random() * 170;
    e.vx = -(140 + g.wave * 6);
  } else if (kind === 'darter') {
    e.y = 90 + Math.random() * 110;
    e.vx = -(200 + g.wave * 8);
    e.vy = 0;
    e.state = 'cruise';
  } else if (kind === 'gunner') {
    e.y = 70 + Math.random() * 120;
    e.vx = -160;
    e.holdX = W - 140 - Math.random() * 80;
    e.holdT = 9;
    e.state = 'enter';
  } else if (kind === 'bomber') {
    e.y = 50 + Math.random() * 60;
    e.vx = -(110 + g.wave * 4);
  } else if (kind === 'jetski') {
    e.vx = -(235 + g.wave * 8);
  } else if (kind === 'patrol') {
    e.vx = -(80 + g.wave * 3);
  }
  g.enemies.push(e);
}

function spawnMonster(g: Game): void {
  const def = monsterOf(g);
  const tier = Math.floor((g.level - 1) / MONSTERS.length); // loops get meaner
  const boss: Monster = {
    key: def.key,
    name: def.name,
    w: def.w,
    hitH: def.hitH,
    r: def.r,
    hp: def.hp + tier * 60 + (g.level - 1) * 12,
    maxHp: def.hp + tier * 60 + (g.level - 1) * 12,
    x: W + 140,
    y: SEA_Y,
    cy: SEA_Y - def.hitH,
    t: 0,
    attackT: 2.6,
    pattern: -1,
    entering: true,
    flash: 0,
  };
  g.boss = boss;
  g.portal = null;
}

function spawnCellPattern(g: Game): void {
  const kind = Math.random();
  const x0 = W + 50;
  if (kind < 0.4) {
    for (let i = 0; i < 6; i++) {
      g.cells.push({
        x: x0 + i * 38,
        yOff: 55 + Math.sin((i / 5) * Math.PI) * 85,
        surface: false,
        t: Math.random() * 6,
        value: 5,
      });
    }
  } else if (kind < 0.7) {
    const h = 65 + Math.random() * 60;
    for (let i = 0; i < 5; i++) {
      g.cells.push({
        x: x0 + i * 42,
        yOff: h,
        surface: false,
        t: Math.random() * 6,
        value: 5,
      });
    }
  } else {
    for (let i = 0; i < 5; i++) {
      g.cells.push({
        x: x0 + i * 46,
        yOff: 14,
        surface: true,
        t: Math.random() * 6,
        value: 5,
      });
    }
  }
}

/* Golden pearl patterns for the grotto: denser, richer than the fairway */
function spawnGrottoBounty(g: Game): void {
  const x0 = W + 40;
  const arc = Math.random() < 0.6;
  if (arc) {
    for (let i = 0; i < 7; i++) {
      g.cells.push({
        x: x0 + i * 34,
        yOff: 40 + Math.sin((i / 6) * Math.PI) * 95,
        surface: false,
        t: Math.random() * 6,
        value: 25,
      });
    }
  } else {
    for (let i = 0; i < 6; i++) {
      g.cells.push({
        x: x0 + i * 40,
        yOff: 14,
        surface: true,
        t: Math.random() * 6,
        value: 25,
      });
    }
  }
}

/** Midpoint of the warp flash: swap worlds behind the light. */
function switchRealm(g: Game): void {
  if (g.warpDir === 'in') {
    g.realm = 'grotto';
    g.grottoT = GROTTO_TIME;
    g.chestT = 1.2;
    g.cellT = 0.4;
    g.enemies = [];
    g.enemyBullets = [];
    g.mines = [];
    g.cells = [];
    g.powerups = [];
    g.portal = null;
    g.player.dive = 0;
    g.player.depth = 0;
    floatText(g, W / 2, 170, '✦ THE GROTTO ✦', '#BFFFEF');
    floatText(g, W / 2, 196, 'gather the pearls — stomp the chests', '#7FE3D0');
  } else {
    g.realm = 'sea';
    g.cells = [];
    g.chests = [];
    g.powerups = [];
    g.cellT = 3;
    g.portalCd = 60 + Math.random() * 45;
    /* the Grotto's Blessing: leave with every capability maxed */
    const p = g.player;
    p.hp = PLAYER.MAX_HP;
    p.laser = 4;
    p.rapid = 10;
    p.shield = 8;
    p.missiles = MISSILE.MAX;
    floatText(g, W / 2, 150, "✦ THE GROTTO'S BLESSING ✦", '#FFD23F');
    floatText(
      g,
      W / 2,
      176,
      'full hull · max laser · shield · full missile rack',
      '#BFFFEF',
    );
  }
}

/* ------------------------------------------------------------------ */
/* Particles                                                            */
/* ------------------------------------------------------------------ */
function burst(
  g: Game,
  x: number,
  y: number,
  n: number,
  palette: readonly string[],
  speed = 160,
): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    g.particles.push({
      type: 'spark',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.4 + Math.random() * 0.4,
      maxLife: 0.8,
      color: palette[Math.floor(Math.random() * palette.length)],
      size: 2 + Math.random() * 3,
    });
  }
}

function splash(g: Game, x: number, n = 10, oomph = 1): void {
  const y = waterY(g, x);
  g.particles.push({
    type: 'splat',
    x,
    y: y + 2,
    vx: -SCROLL * 0.4,
    vy: 0,
    r: 6,
    vr: 90 * oomph,
    life: 0.45,
    maxLife: 0.45,
    color: '#BFE8FF',
  });
  for (let i = 0; i < n; i++) {
    g.particles.push({
      type: 'drop',
      x: x + (Math.random() - 0.5) * 20,
      y: y - 2,
      vx: (Math.random() - 0.5) * 150 - 30,
      vy: (-120 - Math.random() * 170) * oomph,
      life: 0.5 + Math.random() * 0.3,
      maxLife: 0.8,
      color: Math.random() < 0.5 ? '#BFE8FF' : '#7FB8D8',
      size: 2 + Math.random() * 2.5,
    });
  }
}

function foam(g: Game, x: number, y: number, vx: number): void {
  g.particles.push({
    type: 'foam',
    x,
    y,
    vx: vx + (Math.random() - 0.5) * 20,
    vy: (Math.random() - 0.5) * 8,
    life: 0.5 + Math.random() * 0.5,
    maxLife: 1,
    color: '#D8F0FF',
    size: 2.5 + Math.random() * 3.5,
  });
}

function bubble(g: Game, x: number, y: number): void {
  g.particles.push({
    type: 'bub',
    x: x + (Math.random() - 0.5) * 14,
    y,
    vx: (Math.random() - 0.5) * 12,
    vy: -(40 + Math.random() * 50),
    life: 0.5 + Math.random() * 0.5,
    maxLife: 1,
    color: '#BFE8FF',
    size: 1.4 + Math.random() * 2,
  });
}

function floatText(
  g: Game,
  x: number,
  y: number,
  str: string,
  color = '#FFE066',
): void {
  g.particles.push({
    type: 'text',
    x,
    y,
    vx: 0,
    vy: -42,
    life: 0.9,
    maxLife: 0.9,
    str,
    color,
    size: 13,
  });
}

/* ------------------------------------------------------------------ */
/* Combat helpers                                                       */
/* ------------------------------------------------------------------ */
function dropPowerup(
  g: Game,
  x: number,
  y: number,
  forced?: PowerupKind,
): void {
  if (!forced && Math.random() > 0.16) return;
  const kind =
    forced || POWERUP_KINDS[Math.floor(Math.random() * POWERUP_KINDS.length)];
  g.powerups.push({ kind, x, y, vy: 85, floating: false, t: 0 });
}

function damagePlayer(g: Game, audio: AudioEngine, n: number): void {
  const p = g.player;
  if (g.over) return;
  if (p.shield > 0) {
    burst(g, p.x, p.y - 36, 8, ['#6FE3FF', '#BFF4FF'], 120);
    audio.hit();
    return;
  }
  if (p.invuln > 0) return;
  p.hp -= n;
  p.invuln = 1.4;
  g.combo = 1;
  g.comboKills = 0;
  g.comboT = 0;
  g.hurtFlash = 1;
  p.laser = Math.max(1, p.laser - 1);
  g.shake = Math.max(g.shake, 8);
  audio.hurt();
  burst(g, p.x, p.y - 30, 14, ['#FFD23F', '#FF8C42', '#FFFFFF']);
  if (p.hp <= 0) {
    p.hp = 0;
    g.over = true; /* the capsize sequence runs on g.deathT */
    g.deathT = 0;
    g.hi = Math.max(g.hi, g.score);
    g.shake = 16;
    burst(
      g,
      p.x,
      p.y - 26,
      30,
      ['#FFD23F', '#FF8C42', '#FF5454', '#FFFFFF'],
      220,
    );
    splash(g, p.x, 22, 1.4);
    audio.explode();
  }
}

function killEnemy(g: Game, audio: AudioEngine, e: Enemy, bonus = ''): void {
  g.comboKills += 1;
  g.comboT = 4;
  g.combo = Math.min(5, 1 + Math.floor(g.comboKills / 3));
  const pts = e.score * g.combo;
  g.score += pts;
  burst(g, e.x, e.y, 14, ['#FF8C42', '#FFD23F', '#FF5454']);
  if (e.surface) splash(g, e.x, 12);
  floatText(
    g,
    e.x,
    e.y - 10,
    `+${pts}${g.combo > 1 ? ` x${g.combo}` : ''}${bonus}`,
  );
  dropPowerup(g, e.x, e.y);
  audio.explode();
  g.shake = Math.max(g.shake, 3);
}

/** Detonate a missile: direct-hit burst plus splash damage in a radius. */
function detonateMissile(
  g: Game,
  audio: AudioEngine,
  x: number,
  y: number,
): void {
  burst(g, x, y, 26, ['#FF8C42', '#FFD23F', '#FFFFFF', '#FF5454'], 230);
  g.particles.push({
    type: 'splat',
    x,
    y,
    vx: 0,
    vy: 0,
    r: 10,
    vr: 260,
    life: 0.35,
    maxLife: 0.35,
    color: '#FFD9A0',
  });
  if (y >= waterY(g, x) - 10) splash(g, x, 14, 1.2);
  g.shake = Math.max(g.shake, 9);
  audio.boom();

  const r2 = MISSILE.AOE_R * MISSILE.AOE_R;
  for (const e of g.enemies) {
    const dx = e.x - x,
      dy = e.y - y;
    if (dx * dx + dy * dy < r2) e.hp -= MISSILE.AOE_DMG;
  }
  for (const m of g.mines) {
    const dx = m.x - x,
      dy = m.y - y;
    if (dx * dx + dy * dy < r2) {
      m.dead = true;
      burst(g, m.x, m.y, 10, ['#FF8C42', '#FFD23F'], 130);
    }
  }
  if (g.boss) {
    const dx = g.boss.x - x,
      dy = g.boss.cy - y;
    if (dx * dx + dy * dy < r2) {
      g.boss.hp -= MISSILE.AOE_DMG;
      g.boss.flash = 1;
    }
  }
}

/* ------------------------------------------------------------------ */
/* World ambience (shared with attract mode)                            */
/* ------------------------------------------------------------------ */
function updateWorld(g: Game, dt: number): void {
  g.t += dt;
  g.dist += SCROLL * dt;

  /* the coast slides in when a monster holds the fairway */
  const coastTarget = g.boss || g.bossPending ? 1 : 0;
  g.coastT += (coastTarget - g.coastT) * Math.min(1, dt * 0.9);

  for (const sb of g.substations) {
    sb.x -= SCROLL * 0.5 * dt;
    if (sb.x < -320) {
      sb.x = W + 500 + Math.random() * 700;
      sb.s = 0.75 + Math.random() * 0.4;
    }
  }

  for (const c of g.clouds) {
    c.x -= SCROLL * c.depth * dt;
    if (c.x + c.w < -20) {
      c.x = W + c.w;
      c.y = 40 + Math.random() * 160;
    }
  }
  for (const ft of g.farTurbines) {
    ft.x -= SCROLL * 0.22 * dt;
    ft.a += ft.spin * dt;
    if (ft.x < -40) ft.x = W + 40 + Math.random() * 80;
  }
  for (const nt of g.nearTurbines) {
    nt.x -= SCROLL * dt;
    nt.a += nt.spin * dt;
  }
  g.nearTurbines = g.nearTurbines.filter((nt) => nt.x > -120);
  const last = g.nearTurbines[g.nearTurbines.length - 1];
  if (!last || last.x < W + 60) {
    g.nearTurbines.push({
      x: (last ? last.x : W) + 380 + Math.random() * 240,
      s: 0.8 + Math.random() * 0.4,
      a: Math.random() * 6,
      spin: 0.9 + Math.random() * 0.6,
    });
  }

  /* fish hold loosely against the current */
  for (const f of g.fish) {
    f.x += (f.vx - 18) * dt;
    f.y += Math.sin(g.t * 2.2 + f.ph) * 8 * dt;
    if (f.x < -24) {
      f.x = W + 24;
      f.y = SEA_Y + 32 + Math.random() * (H - SEA_Y - 70);
      f.vx = -(22 + Math.random() * 48);
      f.s = 0.6 + Math.random() * 0.9;
    }
  }

  for (const pt of g.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.type === 'drop') pt.vy += 900 * dt;
    if (pt.type === 'splat') pt.r += pt.vr * dt;
  }
  g.particles = g.particles.filter((pt) => pt.life > 0);

  g.shake = Math.max(0, g.shake - 28 * dt);
  g.hurtFlash = Math.max(0, g.hurtFlash - dt * 2.2);
}

/* ------------------------------------------------------------------ */
/* Update                                                               */
/* ------------------------------------------------------------------ */
function update(
  g: Game,
  dt: number,
  input: InputState,
  audio: AudioEngine,
): void {
  updateWorld(g, dt);
  const p = g.player;

  /* --- warp transition: the world swaps behind the flash --- */
  if (g.warpT > 0) {
    const before = g.warpT;
    g.warpT = Math.max(0, g.warpT - dt);
    if (before > WARP_MID && g.warpT <= WARP_MID) switchRealm(g);
  }

  /* --- capsize sequence --- */
  if (g.over) {
    g.deathT += dt;
    if (g.deathT < 1.4 && Math.random() < dt * 22) {
      bubble(g, p.x, waterY(g, p.x) + 6 + g.deathT * 22);
      if (Math.random() < 0.3)
        foam(g, p.x + (Math.random() - 0.5) * 50, waterY(g, p.x) + 2, -40);
    }
  }

  /* --- level / wave flow (open sea only; the grotto is out of time) --- */
  if (!g.over && g.realm === 'sea' && g.warpT <= 0) {
    if (g.waveInLevel === 0) {
      g.wave += 1;
      g.waveInLevel = 1;
      g.waveState = 'intro';
      g.waveTimer = 2.6;
      g.spawnQueue = buildQueue(g.wave);
    }
    if (g.waveState === 'intro') {
      g.waveTimer -= dt;
      if (g.waveTimer <= 0) {
        g.waveState = 'active';
        if (g.bossPending) {
          spawnMonster(g);
          g.bossPending = false;
          audio.bossWarn();
        }
      }
    } else if (g.waveState === 'active') {
      if (g.spawnQueue.length > 0) {
        g.spawnTimer -= dt;
        if (g.spawnTimer <= 0) {
          const nextKind = g.spawnQueue.shift();
          if (nextKind !== undefined) spawnEnemy(g, nextKind);
          g.spawnTimer =
            Math.max(0.45, 1.4 - g.wave * 0.06) * (0.7 + Math.random() * 0.6);
        }
      } else if (g.enemies.length === 0 && !g.boss) {
        g.score += 50 * g.wave;
        floatText(g, W / 2, 160, `WAVE CLEAR +${50 * g.wave}`, '#9FE870');
        if (g.waveInLevel >= WAVES_PER_LEVEL) {
          /* the rival is waiting at the edge of the port */
          g.bossPending = true;
          g.waveState = 'intro';
          g.waveTimer = 2.8;
          g.spawnQueue = [];
        } else {
          g.wave += 1;
          g.waveInLevel += 1;
          g.waveState = 'intro';
          g.waveTimer = 2.2;
          g.spawnQueue = buildQueue(g.wave);
        }
      }
      if (g.wave >= 3 && !g.boss) {
        g.hazardT -= dt;
        if (g.hazardT <= 0) {
          g.hazardT = 5 + Math.random() * 4;
          g.mines.push({
            x: W + 30,
            hp: 2,
            state: 'surface',
            vy: 0,
            y: 0,
            t: 0,
          });
        }
      }

      /* a whirlpool sometimes opens in the fairway — never during a duel */
      if (!g.boss && !g.bossPending && g.wave >= 2) {
        g.portalCd -= dt;
        if (g.portalCd <= 0 && !g.portal) {
          g.portal = { x: W + 30, t: 0 };
          g.portalCd = 60 + Math.random() * 45;
        }
      }
    }

    g.cellT -= dt;
    if (g.cellT <= 0) {
      g.cellT = 4 + Math.random() * 3.5;
      spawnCellPattern(g);
    }

    if (g.portal) {
      g.portal.t += dt;
      g.portal.x -= SCROLL * 0.55 * dt;
      if (g.portal.x < -60) g.portal = null;
    }

    /* combo decays unless fed */
    if (g.comboT > 0) {
      g.comboT -= dt;
      if (g.comboT <= 0) {
        g.combo = 1;
        g.comboKills = 0;
      }
    }
  }

  /* --- the grotto: a timed pocket of wonders --- */
  if (!g.over && g.realm === 'grotto' && g.warpT <= 0) {
    g.grottoT -= dt;
    if (g.grottoT <= 0) {
      g.grottoT = 0;
      g.warpDir = 'out';
      g.warpT = WARP_TIME;
      audio.warp();
    }
    g.cellT -= dt;
    if (g.cellT <= 0) {
      g.cellT = 1.1 + Math.random() * 0.7;
      spawnGrottoBounty(g);
    }
    g.chestT -= dt;
    if (g.chestT <= 0 && g.grottoT > 3.5) {
      g.chestT = 3.6 + Math.random() * 1.4;
      g.chests.push({ x: W + 40, t: 0, opened: false });
    }
    for (const ch of g.chests) {
      ch.t += dt;
      ch.x -= SCROLL * 0.9 * dt;
    }
    g.chests = g.chests.filter((ch) => ch.x > -50);
  }

  /* --- player: sail, ride the swell, hop, dive --- */
  if (!g.over && g.warpT <= 0) {
    let dx = 0;
    if (input.keys.has('ArrowLeft') || input.keys.has('KeyA')) dx -= 1;
    if (input.keys.has('ArrowRight') || input.keys.has('KeyD')) dx += 1;
    if (input.pointerX !== null) {
      const tx = input.pointerX - p.x;
      p.vx =
        Math.abs(tx) < 6
          ? 0
          : Math.sign(tx) * Math.min(Math.abs(tx) * 8, PLAYER.SPEED * 1.1);
    } else {
      p.vx = dx * PLAYER.SPEED;
    }
    p.x = Math.max(PLAYER.X_MIN, Math.min(PLAYER.X_MAX, p.x + p.vx * dt));

    /* hop: buffered + coyote */
    if (input.jumpBuf > 0) input.jumpBuf -= dt;
    if (!p.airborne) p.coyote = 0.09;
    else p.coyote = Math.max(0, p.coyote - dt);

    if (input.jumpBuf > 0 && p.dive <= 0 && (!p.airborne || p.coyote > 0)) {
      input.jumpBuf = 0;
      p.coyote = 0;
      p.airborne = true;
      p.vy = PLAYER.JUMP_V;
      splash(g, p.x, 7, 0.7);
      audio.jump();
    } else if (input.jumpBuf > 0 && p.airborne && p.airJumps > 0) {
      /* double jump: one extra kick off thin air */
      input.jumpBuf = 0;
      p.airJumps -= 1;
      p.vy = PLAYER.DOUBLE_JUMP_V;
      burst(g, p.x, p.y - 6, 8, ['#BFE8FF', '#FFFFFF'], 90);
      audio.doubleJump();
    }

    /* dive: slip under the surface for a beat */
    p.diveCd = Math.max(0, p.diveCd - dt);
    if (input.diveBuf > 0) input.diveBuf -= dt;
    if (input.diveBuf > 0 && !p.airborne && p.dive <= 0 && p.diveCd <= 0) {
      input.diveBuf = 0;
      if (g.realm === 'sea' && g.portal && Math.abs(p.x - g.portal.x) < 46) {
        /* down the whirlpool: warp to the grotto */
        g.warpDir = 'in';
        g.warpT = WARP_TIME;
        splash(g, p.x, 16, 1.3);
        audio.warp();
      } else {
        p.dive = DIVE_TIME;
        p.diveCd = DIVE_CD;
        splash(g, p.x, 9, 0.9);
        audio.dive();
      }
    }
    if (p.dive > 0) {
      p.dive = Math.max(0, p.dive - dt);
      const q = 1 - p.dive / DIVE_TIME;
      p.depth = Math.sin(q * Math.PI) * DIVE_DEPTH;
      if (Math.random() < dt * 26)
        bubble(g, p.x, waterY(g, p.x) + 8 + p.depth * 0.5);
      if (p.dive === 0) {
        p.depth = 0;
        splash(g, p.x, 8, 0.8);
        audio.splash();
      }
    }

    const surf = waterY(g, p.x);
    if (p.airborne) {
      p.vy += GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.vy > 0 && p.y >= surf) {
        p.y = surf;
        p.airborne = false;
        p.airJumps = PLAYER.AIR_JUMPS;
        splash(g, p.x, 10, Math.min(1.3, p.vy / 420));
        audio.splash();
        p.vy = 0;
      }
    } else {
      p.y += (surf - p.y) * Math.min(1, dt * 14);
    }

    p.fireCd -= dt;
    p.invuln = Math.max(0, p.invuln - dt);
    p.shield = Math.max(0, p.shield - dt);
    p.rapid = Math.max(0, p.rapid - dt);
    p.scanT += dt;

    if (!p.airborne && p.dive <= 0) {
      p.wakeT -= dt;
      if (p.wakeT <= 0) {
        p.wakeT = 0.05;
        foam(g, p.x - 34, surf + 2, -70 - p.vx * 0.2);
        if (p.vx > 60) foam(g, p.x + 34, surf, -40);
      }
    }

    /* --- auto-fire LIDAR ---
       Open water: vertical survey beam, skyward.
       Monster duel: the head swings 90° — horizontal scanning, broadside right. */
    if (p.fireCd <= 0 && p.dive <= 0) {
      p.fireCd = p.rapid > 0 ? 0.11 : 0.21;
      if (g.boss) {
        const tipX = p.x + 10;
        const tipY = p.y - 56;
        const mk = (oy: number, vy: number, dmg: number, w: number): void =>
          void g.bolts.push({ x: tipX, y: tipY + oy, vx: 620, vy, dmg, w });
        if (p.laser === 1) mk(0, 0, 1, 4);
        if (p.laser >= 2) {
          mk(-9, 0, 1, 3.5);
          mk(9, 0, 1, 3.5);
        }
        if (p.laser >= 3) mk(0, 0, 2, 5);
        if (p.laser >= 4) {
          mk(-16, -80, 1, 3);
          mk(16, 80, 1, 3);
        }
      } else {
        const tipY = p.y - PLAYER.TIP_OFFSET;
        const mk = (ox: number, vx: number, dmg: number, w: number): void =>
          void g.bolts.push({ x: p.x + ox, y: tipY, vx, vy: -560, dmg, w });
        if (p.laser === 1) mk(0, 0, 1, 4);
        if (p.laser >= 2) {
          mk(-12, 0, 1, 3.5);
          mk(12, 0, 1, 3.5);
        }
        if (p.laser >= 3) mk(0, 0, 2, 5);
        if (p.laser >= 4) {
          mk(-18, -110, 1, 3);
          mk(18, 110, 1, 3);
        }
      }
      audio.shoot();
    }

    /* ballistic missile: precious, loud, area-denial */
    if (input.missileBuf > 0) input.missileBuf -= dt;
    if (input.missileBuf > 0 && p.missiles > 0 && p.dive <= 0) {
      input.missileBuf = 0;
      p.missiles -= 1;
      g.missiles.push({
        x: p.x + 6,
        y: p.y - PLAYER.TIP_OFFSET,
        vx: MISSILE.VX,
        vy: MISSILE.VY,
        t: 0,
      });
      g.shake = Math.max(g.shake, 3);
      audio.launch();
    }
  }

  /* --- bolts --- */
  for (const b of g.bolts) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  g.bolts = g.bolts.filter(
    (b) => b.y > -30 && b.y < H && b.x > -20 && b.x < W + 30,
  );

  /* --- missiles: gravity arcs that end loudly --- */
  for (const ms of g.missiles) {
    ms.t += dt;
    ms.vy += MISSILE.G * dt;
    ms.x += ms.vx * dt;
    ms.y += ms.vy * dt;
    /* exhaust trail */
    if (Math.random() < dt * 40) {
      g.particles.push({
        type: 'spark',
        x: ms.x - 8,
        y: ms.y,
        vx: -40 + (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
        color: Math.random() < 0.5 ? '#FFD23F' : '#AAB4BE',
        size: 2 + Math.random() * 2,
      });
    }
    /* direct hits */
    for (const e of g.enemies) {
      const dx = ms.x - e.x,
        dy = ms.y - e.y;
      if (dx * dx + dy * dy < (e.r + 8) * (e.r + 8)) {
        e.hp -= MISSILE.DIRECT;
        ms.dead = true;
        break;
      }
    }
    if (!ms.dead && g.boss) {
      const bs = g.boss;
      const dx = ms.x - bs.x,
        dy = ms.y - bs.cy;
      if (dx * dx + dy * dy < (bs.r + 8) * (bs.r + 8)) {
        bs.hp -= MISSILE.DIRECT;
        bs.flash = 1;
        ms.dead = true;
      }
    }
    if (!ms.dead) {
      for (const m of g.mines) {
        const dx = ms.x - m.x,
          dy = ms.y - m.y;
        if (dx * dx + dy * dy < 22 * 22) {
          ms.dead = true;
          break;
        }
      }
    }
    /* water impact or leaving the arena */
    if (!ms.dead && ms.y >= waterY(g, ms.x) - 2) ms.dead = true;
    if (ms.dead) detonateMissile(g, audio, ms.x, ms.y);
  }
  g.missiles = g.missiles.filter(
    (ms) => !ms.dead && ms.x < W + 60 && ms.y > -60,
  );

  /* --- enemies --- */
  for (const e of g.enemies) {
    e.t += dt;
    if (e.kind === 'scout') {
      e.x += e.vx * dt;
      e.y = e.baseY + Math.sin(e.t * 2.6 + e.phase) * 30;
    } else if (e.kind === 'darter') {
      if (e.state === 'cruise') {
        e.x += e.vx * dt;
        if (e.x - g.player.x < 170 && e.x > g.player.x) {
          e.state = 'dive';
          e.vx = -170;
          e.vy = 300;
        }
      } else if (e.state === 'dive') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y > waterY(g, e.x) - 55) e.state = 'climb';
      } else {
        e.x += -230 * dt;
        e.y += -260 * dt;
      }
    } else if (e.kind === 'gunner') {
      if (e.state === 'enter') {
        e.x += e.vx * dt;
        if (e.x <= e.holdX) e.state = 'hold';
      } else if (e.state === 'hold') {
        e.y += Math.sin(e.t * 1.6 + e.phase) * 36 * dt;
        e.holdT -= dt;
        if (e.holdT <= 0) e.state = 'leave';
        e.fireT -= dt;
        if (e.fireT <= 0) {
          e.fireT = Math.max(1.2, 2.2 - g.wave * 0.05);
          const ang = Math.atan2(g.player.y - 30 - e.y, g.player.x - e.x);
          const sp = 170 + g.wave * 5;
          g.enemyBullets.push({
            x: e.x,
            y: e.y + 10,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp,
            grav: false,
          });
        }
      } else {
        e.x += -240 * dt;
      }
    } else if (e.kind === 'bomber') {
      e.x += e.vx * dt;
      e.y += Math.sin(e.t * 1.5 + e.phase) * 12 * dt;
      e.dropT -= dt;
      if (e.dropT <= 0 && e.x < W - 40 && e.x > 80) {
        e.dropT = 2.2;
        g.mines.push({
          x: e.x,
          y: e.y + 16,
          hp: 2,
          state: 'air',
          vy: 40,
          t: 0,
        });
      }
    } else if (e.kind === 'jetski') {
      e.x += e.vx * dt;
      e.y = waterY(g, e.x) - 10;
      if (Math.random() < dt * 16) foam(g, e.x + 14, e.y + 8, 60);
    } else if (e.kind === 'patrol') {
      e.x += e.vx * dt;
      e.y = waterY(g, e.x) - 18;
      if (Math.random() < dt * 10) foam(g, e.x + 26, e.y + 14, 50);
      e.fireT -= dt;
      if (e.fireT <= 0 && e.x < W - 30) {
        e.fireT = Math.max(1.6, 2.7 - g.wave * 0.05);
        const T = 1.15;
        const vx = Math.max(-300, Math.min(300, (g.player.x - e.x) / T));
        const vy = (g.player.y - 24 - e.y - 0.5 * MORTAR_G * T * T) / T;
        g.enemyBullets.push({ x: e.x - 30, y: e.y - 28, vx, vy, grav: true });
      }
    }
  }
  g.enemies = g.enemies.filter((e) => e.x > -80 && e.y > -60);

  /* --- the monster: a rival buoy riding the same swell --- */
  if (g.boss) {
    const bs = g.boss;
    bs.t += dt;
    bs.flash = Math.max(0, bs.flash - dt * 5);
    bs.y = waterY(g, bs.x);
    bs.cy = bs.y - bs.hitH;
    if (bs.entering) {
      bs.x -= 85 * dt;
      if (bs.x <= W - 150) {
        bs.x = W - 150;
        bs.entering = false;
      }
    } else {
      bs.x = W - 150 + Math.sin(bs.t * 0.4) * 26;
      bs.attackT -= dt;
      if (bs.attackT <= 0) {
        bs.attackT = Math.max(1.5, 2.6 - g.level * 0.08);
        bs.pattern = (bs.pattern + 1) % 3;
        if (bs.pattern === 0) {
          /* skimmer volley along the surface — dive under it */
          const sy = bs.y - 24;
          const sp = 245 + g.level * 12;
          g.enemyBullets.push({
            x: bs.x - bs.w * 0.4,
            y: sy,
            vx: -sp,
            vy: 0,
            grav: false,
            skim: true,
          });
          g.enemyBullets.push({
            x: bs.x - bs.w * 0.4 + 46,
            y: sy - 4,
            vx: -sp,
            vy: 0,
            grav: false,
            skim: true,
          });
        } else if (bs.pattern === 1) {
          /* twin mortars at the deck */
          for (const T of [1.05, 1.35]) {
            const vx = Math.max(-320, Math.min(320, (g.player.x - bs.x) / T));
            const vy = (g.player.y - 24 - bs.cy - 0.5 * MORTAR_G * T * T) / T;
            g.enemyBullets.push({
              x: bs.x - 14,
              y: bs.cy - 10,
              vx,
              vy,
              grav: true,
            });
          }
        } else {
          /* call in rogue work tugs */
          const surfaceCount = g.enemies.filter((e) => e.surface).length;
          if (surfaceCount < 3) {
            spawnEnemy(g, 'jetski');
            spawnEnemy(g, 'jetski');
          }
        }
      }
    }
  }

  /* --- enemy bullets --- */
  for (const b of g.enemyBullets) {
    if (b.grav) b.vy += MORTAR_G * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  g.enemyBullets = g.enemyBullets.filter((b) => {
    if (!b.skim && b.y > waterY(g, b.x) + 4) {
      splash(g, b.x, 4, 0.6);
      return false;
    }
    return b.y > -20 && b.y < H + 20 && b.x > -20 && b.x < W + 20;
  });

  /* --- mines --- */
  for (const m of g.mines) {
    m.t += dt;
    if (m.state === 'air') {
      m.vy += 500 * dt;
      m.y += m.vy * dt;
      if (m.y >= waterY(g, m.x) - 8) {
        m.state = 'surface';
        splash(g, m.x, 12);
        audio.splash();
      }
    } else {
      m.x -= (SCROLL + 25) * dt;
      m.y = waterY(g, m.x) - 8;
    }
  }
  g.mines = g.mines.filter((m) => m.x > -40);

  /* --- powerups --- */
  for (const u of g.powerups) {
    u.t += dt;
    if (!u.floating) {
      u.y += u.vy * dt;
      if (u.y >= waterY(g, u.x) - 12) {
        u.floating = true;
        splash(g, u.x, 6, 0.7);
      }
    } else {
      u.x -= SCROLL * 0.85 * dt;
      u.y = waterY(g, u.x) - 12 + Math.sin(u.t * 2.5) * 2;
    }
  }
  g.powerups = g.powerups.filter((u) => u.x > -30);

  /* --- energy cells --- */
  for (const c of g.cells) {
    c.t += dt;
    c.x -= SCROLL * dt;
  }
  g.cells = g.cells.filter((c) => c.x > -20);

  /* --- collisions: bolts vs aerial enemies / monster / falling mines --- */
  for (const b of g.bolts) {
    if (b.hit) continue;
    for (const e of g.enemies) {
      if (e.surface && !g.boss)
        continue; /* vertical beam never reaches the sea... */
      if (e.surface && g.boss && b.vx < 200)
        continue; /* ...horizontal beam does */
      const dx = b.x - e.x,
        dy = b.y - e.y;
      if (dx * dx + dy * dy < (e.r + b.w) * (e.r + b.w)) {
        b.hit = true;
        e.hp -= b.dmg;
        burst(g, b.x, b.y, 3, ['#9FE870', '#D4FF9A'], 90);
        audio.hit();
        break;
      }
    }
    if (b.hit) continue;
    if (g.boss) {
      const bs = g.boss,
        dx = b.x - bs.x,
        dy = b.y - bs.cy;
      if (dx * dx + dy * dy < (bs.r + b.w) * (bs.r + b.w)) {
        b.hit = true;
        bs.hp -= b.dmg;
        bs.flash = 1;
        burst(g, b.x, b.y, 3, ['#9FE870', '#D4FF9A'], 90);
        audio.hit();
        continue;
      }
    }
    for (const m of g.mines) {
      if (m.state !== 'air') continue;
      const dx = b.x - m.x,
        dy = b.y - m.y;
      if (dx * dx + dy * dy < 18 * 18) {
        b.hit = true;
        m.hp -= b.dmg;
        if (m.hp <= 0) {
          m.dead = true;
          g.comboKills += 1;
          g.comboT = 4;
          g.combo = Math.min(5, 1 + Math.floor(g.comboKills / 3));
          const pts = 20 * g.combo;
          g.score += pts;
          floatText(g, m.x, m.y, `+${pts}`);
          burst(g, m.x, m.y, 12, ['#FF8C42', '#FFD23F']);
          audio.explode();
        }
        break;
      }
    }
  }
  g.bolts = g.bolts.filter((b) => !b.hit);

  const dead = g.enemies.filter((e) => e.hp <= 0);
  for (const e of dead) killEnemy(g, audio, e);
  g.enemies = g.enemies.filter((e) => e.hp > 0);
  g.mines = g.mines.filter((m) => !m.dead);

  /* --- monster down: level clear --- */
  if (g.boss && g.boss.hp <= 0) {
    const bs = g.boss;
    const bonus = 500 + 150 * g.level;
    g.score += bonus;
    floatText(g, bs.x, bs.cy, `+${bonus}`, '#9FE870');
    floatText(g, W / 2, 150, `LEVEL ${g.level} CLEAR`, '#9FE870');
    burst(
      g,
      bs.x,
      bs.cy,
      50,
      ['#FF8C42', '#FFD23F', '#FF5454', '#FFFFFF'],
      280,
    );
    splash(g, bs.x, 26, 1.5);
    dropPowerup(g, bs.x - 30, bs.cy, 'laser');
    dropPowerup(g, bs.x, bs.cy, 'repair');
    dropPowerup(g, bs.x + 30, bs.cy, 'rapid');
    g.shake = 14;
    audio.explode();
    audio.levelClear();
    g.boss = null;
    g.level += 1;
    g.checkpoint = g.level; /* respawn here after a wipe */
    g.checkpointScore = g.score; /* score banked at the checkpoint */
    floatText(g, W / 2, 186, `CHECKPOINT · ${themeOf(g).name}`, '#6FE3FF');
    g.wave += 1;
    g.waveInLevel = 1;
    g.waveState = 'intro';
    g.waveTimer = 3;
    g.spawnQueue = buildQueue(g.wave);
  }

  /* --- collisions vs player --- */
  if (!g.over) {
    const px = p.x,
      py = p.y + p.depth - 22;
    const falling = p.airborne && p.vy > 120;
    const submerged =
      p.depth > 12; /* under the surface: untouchable, also unarmed */

    if (!submerged) {
      for (const e of g.enemies) {
        const dx = e.x - px,
          dy = e.y - py;
        const rr = e.r + PLAYER.HIT_R - 4;
        if (dx * dx + dy * dy >= rr * rr) continue;

        if (falling && p.y - 8 < e.y) {
          e.hp -= e.stompDmg;
          p.vy = PLAYER.STOMP_BOUNCE;
          p.airborne = true;
          p.airJumps = PLAYER.AIR_JUMPS;
          audio.stomp();
          burst(g, e.x, e.y - 8, 8, ['#FFE066', '#FFFFFF'], 110);
          if (e.hp <= 0) killEnemy(g, audio, e, ' STOMP');
          else floatText(g, e.x, e.y - 14, 'STOMP', '#FFE066');
        } else {
          e.hp = 0;
          burst(g, e.x, e.y, 12, ['#FF8C42', '#FFD23F']);
          if (e.surface) splash(g, e.x, 8);
          damagePlayer(g, audio, 2);
        }
      }
      g.enemies = g.enemies.filter((e) => e.hp > 0);

      if (g.boss) {
        const bs = g.boss,
          dx = bs.x - px,
          dy = bs.cy - py;
        const rr = bs.r + PLAYER.HIT_R - 6;
        if (dx * dx + dy * dy < rr * rr) {
          if (falling && p.y - 8 < bs.cy) {
            bs.hp -= 2;
            bs.flash = 1;
            p.vy = -420;
            p.airborne = true;
            p.airJumps = PLAYER.AIR_JUMPS;
            audio.stomp();
            burst(g, bs.x, bs.cy - 20, 10, ['#FFE066', '#FFFFFF'], 130);
            floatText(g, bs.x, bs.cy - 30, 'STOMP', '#FFE066');
          } else {
            damagePlayer(g, audio, 2);
          }
        }
      }

      for (const b of g.enemyBullets) {
        const dx = b.x - px,
          dy = b.y - py;
        if (dx * dx + dy * dy < PLAYER.HIT_R * PLAYER.HIT_R) {
          b.dead = true;
          damagePlayer(g, audio, 1);
        }
      }
      g.enemyBullets = g.enemyBullets.filter((b) => !b.dead);

      for (const m of g.mines) {
        const dx = m.x - px,
          dy = m.y - py;
        if (dx * dx + dy * dy < (PLAYER.HIT_R + 8) * (PLAYER.HIT_R + 8)) {
          m.dead = true;
          burst(g, m.x, m.y, 14, ['#FF8C42', '#FF5454']);
          splash(g, m.x, 10);
          damagePlayer(g, audio, 2);
        }
      }
      g.mines = g.mines.filter((m) => !m.dead);
    }

    for (const u of g.powerups) {
      const dx = u.x - px,
        dy = u.y - py;
      if (dx * dx + dy * dy < 40 * 40) {
        u.taken = true;
        audio.power();
        if (u.kind === 'laser') {
          p.laser = Math.min(4, p.laser + 1);
          floatText(
            g,
            px,
            p.y - 95,
            p.laser === 4 ? 'LASER MAX' : 'LASER +1',
            '#9FE870',
          );
        } else if (u.kind === 'rapid') {
          p.rapid = 8;
          floatText(g, px, p.y - 95, 'RAPID FIRE', '#6FE3FF');
        } else if (u.kind === 'shield') {
          p.shield = 6;
          floatText(g, px, p.y - 95, 'SHIELD', '#6FE3FF');
        } else if (u.kind === 'repair') {
          p.hp = Math.min(PLAYER.MAX_HP, p.hp + 2);
          floatText(g, px, p.y - 95, 'REPAIR +2', '#FF9DB0');
        } else {
          p.missiles = Math.min(MISSILE.MAX, p.missiles + 2);
          floatText(g, px, p.y - 95, 'MISSILES +2', '#FF8C42');
        }
      }
    }
    g.powerups = g.powerups.filter((u) => !u.taken);

    for (const c of g.cells) {
      const cy = c.surface ? waterY(g, c.x) - c.yOff : SEA_Y - c.yOff;
      const dx = c.x - px,
        dy = cy - py;
      if (dx * dx + dy * dy < 32 * 32) {
        c.taken = true;
        g.score += c.value;
        if (c.value > 5) {
          audio.sparkle();
          burst(g, c.x, cy, 6, ['#FFD23F', '#FFF0C0'], 90);
          floatText(g, c.x, cy - 10, `+${c.value}`, '#FFD23F');
        } else {
          audio.ding();
          burst(g, c.x, cy, 4, ['#9FE870', '#D4FF9A'], 70);
        }
      }
    }
    g.cells = g.cells.filter((c) => !c.taken);

    /* treasure chests: stomp to burst them open, ?-block style */
    const stomping = p.airborne && p.vy > 120;
    for (const ch of g.chests) {
      if (ch.opened) continue;
      const chy = waterY(g, ch.x) - 12;
      const cdx = ch.x - px,
        cdy = chy - py;
      if (cdx * cdx + cdy * cdy < 36 * 36 && stomping && p.y - 8 < chy) {
        ch.opened = true;
        p.vy = PLAYER.STOMP_BOUNCE;
        p.airborne = true;
        p.airJumps = PLAYER.AIR_JUMPS;
        audio.stomp();
        audio.power();
        burst(g, ch.x, chy - 6, 16, ['#FFD23F', '#FFF0C0', '#FFFFFF'], 150);
        splash(g, ch.x, 10, 0.9);
        floatText(g, ch.x, chy - 24, 'TREASURE!', '#FFD23F');
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          g.cells.push({
            x: ch.x + Math.cos(a) * 46,
            yOff: Math.max(16, 46 + Math.sin(a) * 40),
            surface: false,
            t: Math.random() * 6,
            value: 50,
          });
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Render helpers                                                       */
/* ------------------------------------------------------------------ */
function drawTurbineSide(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  s: number,
  angle: number,
  alpha: number,
  color: string,
  bladeColor?: string,
  accent?: string,
): void {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const near = bladeColor !== undefined;
  const blade = bladeColor || color;

  /* tapered tower with a shaded side for volume */
  ctx.beginPath();
  ctx.moveTo(-6, 6);
  ctx.lineTo(-3.2, -214);
  ctx.lineTo(3.2, -214);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (near) {
    ctx.fillStyle = 'rgba(60, 90, 120, 0.28)'; /* shadow on the right */
    ctx.beginPath();
    ctx.moveTo(1.5, -214);
    ctx.lineTo(3.2, -214);
    ctx.lineTo(6, 6);
    ctx.lineTo(2.6, 6);
    ctx.closePath();
    ctx.fill();
    /* three accent maintenance bands */
    ctx.fillStyle = accent || '#F2D22E';
    for (const yb of [-40, -120, -196]) ctx.fillRect(-5.4, yb, 10.8, 5);
  }

  /* nacelle */
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-13, -224, 26, 17, 6);
  ctx.fill();
  if (near) {
    ctx.fillStyle = 'rgba(60, 90, 120, 0.25)';
    ctx.beginPath();
    ctx.roundRect(-13, -217, 26, 10, 4);
    ctx.fill();
  }

  /* blades: tapered teardrops, with a faint swept blur when spinning fast */
  const drawBlade = (a: number, col: string, w: number): void => {
    ctx.save();
    ctx.translate(0, -216);
    ctx.rotate(a);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.quadraticCurveTo(w * 0.5, -34, 2, -90);
    ctx.quadraticCurveTo(0, -92, -2, -90);
    ctx.quadraticCurveTo(-w * 0.5, -30, 0, -3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  if (near) {
    ctx.globalAlpha = alpha * 0.16; /* motion-blur ghosts */
    for (const off of [-0.28, 0.28]) {
      for (let i = 0; i < 3; i++)
        drawBlade(angle + off + (i * Math.PI * 2) / 3, blade, 7);
    }
    ctx.globalAlpha = alpha;
  }
  for (let i = 0; i < 3; i++)
    drawBlade(angle + (i * Math.PI * 2) / 3, blade, 7);

  /* hub cap */
  ctx.fillStyle = near ? blade : color;
  ctx.beginPath();
  ctx.arc(0, -216, 5.5, 0, Math.PI * 2);
  ctx.fill();
  if (near) {
    ctx.fillStyle = accent || '#F2D22E';
    ctx.beginPath();
    ctx.arc(0, -216, 2.4, 0, Math.PI * 2);
    ctx.fill();
    /* aviation light on the nacelle */
    ctx.restore();
    return;
  }
  ctx.restore();
}

/* Offshore substation platform, mid-parallax */
function drawSubstation(
  ctx: CanvasRenderingContext2D,
  g: Game,
  x: number,
  s: number,
): void {
  const deckY = SEA_Y - 118 * s;
  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = '#27414F';
  ctx.fillRect(x - 70 * s, deckY, 15 * s, SEA_Y - deckY + 26);
  ctx.fillRect(x + 55 * s, deckY, 15 * s, SEA_Y - deckY + 26);
  ctx.fillStyle = '#1B3A50';
  ctx.fillRect(x - 100 * s, deckY - 12 * s, 200 * s, 14 * s);
  ctx.fillStyle = '#2E5E4E';
  ctx.fillRect(x - 92 * s, deckY - 64 * s, 56 * s, 52 * s);
  ctx.fillStyle = '#36586B';
  ctx.fillRect(x - 30 * s, deckY - 50 * s, 38 * s, 38 * s);
  ctx.fillStyle = '#4A6B5A';
  ctx.fillRect(x + 14 * s, deckY - 40 * s, 30 * s, 28 * s);
  ctx.strokeStyle = 'rgba(201, 162, 39, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 92 * s, deckY - 66 * s);
  ctx.lineTo(x - 36 * s, deckY - 66 * s);
  ctx.moveTo(x - 100 * s, deckY - 14 * s);
  ctx.lineTo(x + 100 * s, deckY - 14 * s);
  ctx.stroke();
  ctx.strokeStyle = '#27414F';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(x - 56 * s, deckY - 64 * s);
  ctx.lineTo(x - 56 * s, deckY - 100 * s);
  ctx.lineTo(x - 16 * s, deckY - 88 * s);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, deckY - 88 * s);
  ctx.lineTo(x - 16 * s, deckY - 70 * s);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 52 * s, deckY - 12 * s);
  ctx.lineTo(x + 64 * s, deckY - 96 * s);
  ctx.moveTo(x + 88 * s, deckY - 12 * s);
  ctx.lineTo(x + 76 * s, deckY - 96 * s);
  ctx.moveTo(x + 64 * s, deckY - 96 * s);
  ctx.lineTo(x + 76 * s, deckY - 96 * s);
  ctx.moveTo(x + 55 * s, deckY - 36 * s);
  ctx.lineTo(x + 85 * s, deckY - 36 * s);
  ctx.moveTo(x + 58 * s, deckY - 62 * s);
  ctx.lineTo(x + 82 * s, deckY - 62 * s);
  ctx.stroke();
  ctx.fillStyle = '#27414F';
  ctx.fillRect(x + 92 * s, deckY - 34 * s, 46 * s, 6 * s);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 96 * s, deckY - 28 * s);
  ctx.lineTo(x + 92 * s, deckY - 12 * s);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232, 238, 244, 0.8)';
  ctx.fillRect(x + 98 * s, deckY - 37 * s, 2.5, 2.5);
  ctx.fillRect(x + 130 * s, deckY - 37 * s, 2.5, 2.5);
  const pulse = 0.4 + 0.6 * Math.abs(Math.sin(g.t * 2.4 + x * 0.01));
  ctx.fillStyle = `rgba(255, 84, 84, ${pulse})`;
  ctx.beginPath();
  ctx.arc(x + 70 * s, deckY - 100 * s, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* Underwater jacket foundation with marker lights */
function drawJacket(
  ctx: CanvasRenderingContext2D,
  g: Game,
  x: number,
  topY: number,
  halfW: number,
): void {
  const botY = H - 16;
  const spread = halfW + 14;
  ctx.save();
  ctx.strokeStyle = 'rgba(10, 30, 46, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - halfW, topY);
  ctx.lineTo(x - spread, botY);
  ctx.moveTo(x + halfW, topY);
  ctx.lineTo(x + spread, botY);
  ctx.stroke();
  ctx.lineWidth = 2;
  const rows = 3;
  ctx.beginPath();
  for (let i = 0; i < rows; i++) {
    const f0 = i / rows,
      f1 = (i + 1) / rows;
    const y0 = topY + (botY - topY) * f0;
    const y1 = topY + (botY - topY) * f1;
    const l0 = x - (halfW + (spread - halfW) * f0),
      r0 = x + (halfW + (spread - halfW) * f0);
    const l1 = x - (halfW + (spread - halfW) * f1),
      r1 = x + (halfW + (spread - halfW) * f1);
    ctx.moveTo(l0, y0);
    ctx.lineTo(r1, y1);
    ctx.moveTo(r0, y0);
    ctx.lineTo(l1, y1);
    ctx.moveTo(l1, y1);
    ctx.lineTo(r1, y1);
  }
  ctx.stroke();
  for (let i = 0; i <= rows; i++) {
    const f = i / rows;
    const y = topY + (botY - topY) * f;
    const off = halfW + (spread - halfW) * f;
    const pulse =
      0.25 + 0.55 * Math.abs(Math.sin(g.t * 3 + i * 1.7 + x * 0.03));
    ctx.fillStyle =
      i % 2 === 0
        ? `rgba(111, 227, 255, ${pulse})`
        : `rgba(255, 84, 84, ${pulse})`;
    ctx.beginPath();
    ctx.arc(i % 2 === 0 ? x - off : x + off, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* Coastline with a port town — land ho, and a rival in the fairway */
function drawCoast(ctx: CanvasRenderingContext2D, g: Game, TH: Theme): void {
  if (g.coastT < 0.02) return;
  const ox = (1 - g.coastT) * 340;
  const x0 = W - 330 + ox;
  const baseY = SEA_Y - 3;
  ctx.save();
  ctx.globalAlpha = Math.min(1, g.coastT) * 0.95;

  /* landmass */
  ctx.fillStyle = TH.farT;
  ctx.beginPath();
  ctx.moveTo(x0 - 40, baseY + 9);
  ctx.lineTo(x0, baseY + 2);
  ctx.lineTo(x0 + 50, baseY - 8);
  ctx.lineTo(x0 + 120, baseY - 14);
  ctx.lineTo(x0 + 210, baseY - 10);
  ctx.lineTo(x0 + 290, baseY - 18);
  ctx.lineTo(W + 30 + ox, baseY - 12);
  ctx.lineTo(W + 30 + ox, baseY + 9);
  ctx.closePath();
  ctx.fill();

  /* town: little houses with the odd lit window */
  ctx.fillStyle = 'rgba(8, 18, 28, 0.85)';
  const houses = [
    [130, 10, 12],
    [148, 16, 10],
    [164, 12, 14],
    [186, 20, 12],
    [205, 14, 10],
    [222, 24, 14],
    [244, 16, 11],
    [262, 28, 13],
    [282, 18, 10],
  ];
  for (const [hx, hh, hw] of houses) {
    ctx.fillRect(x0 + hx, baseY - 12 - hh, hw, hh);
  }
  for (let i = 0; i < houses.length; i++) {
    const [hx, hh, hw] = houses[i];
    const lit = Math.sin(g.t * 0.7 + i * 2.6) > -0.2;
    if (!lit) continue;
    ctx.fillStyle = 'rgba(255, 200, 110, 0.85)';
    ctx.fillRect(x0 + hx + hw / 2 - 1, baseY - 12 - hh + 3, 2, 2);
  }

  /* port: two gantry cranes over the quay */
  ctx.strokeStyle = 'rgba(8, 18, 28, 0.9)';
  ctx.lineWidth = 2.5;
  for (const cx of [58, 96]) {
    ctx.beginPath();
    ctx.moveTo(x0 + cx, baseY + 1);
    ctx.lineTo(x0 + cx, baseY - 34);
    ctx.lineTo(x0 + cx + 30, baseY - 34);
    ctx.moveTo(x0 + cx + 22, baseY - 34);
    ctx.lineTo(x0 + cx + 22, baseY - 24);
    ctx.moveTo(x0 + cx - 6, baseY - 26);
    ctx.lineTo(x0 + cx + 8, baseY - 34);
    ctx.stroke();
  }

  /* lighthouse on the point */
  ctx.fillStyle = 'rgba(8, 18, 28, 0.95)';
  ctx.fillRect(x0 + 16, baseY - 24, 6, 26);
  ctx.fillRect(x0 + 14, baseY - 28, 10, 5);
  const beam = Math.abs(Math.sin(g.t * 1.4));
  ctx.fillStyle = `rgba(255, 224, 102, ${0.3 + 0.7 * beam})`;
  ctx.beginPath();
  ctx.arc(x0 + 19, baseY - 26, 2.4, 0, Math.PI * 2);
  ctx.fill();

  /* breakwater with a green entry light */
  ctx.strokeStyle = 'rgba(8, 18, 28, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0 - 64, baseY + 8);
  ctx.lineTo(x0 - 6, baseY + 4);
  ctx.stroke();
  ctx.fillStyle = `rgba(120, 230, 140, ${0.4 + 0.6 * Math.abs(Math.sin(g.t * 2.1 + 1))})`;
  ctx.beginPath();
  ctx.arc(x0 - 62, baseY + 5, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, t: number): void {
  ctx.save();
  ctx.translate(e.x, e.y);

  const drone = (w: number, accent?: (w: number, h: number) => void): void => {
    const sp = SPRITES.drone;
    if (sp.ready && sp.img) {
      const h = w * (sp.img.height / sp.img.width);
      ctx.drawImage(sp.img, -w / 2, -h / 2, w, h);
      if (accent) accent(w, h);
    } else {
      ctx.fillStyle = '#E06C2B';
      ctx.strokeStyle = '#2A3744';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -w * 0.18, w, w * 0.36, 4);
      ctx.fill();
      ctx.stroke();
    }
  };

  if (e.kind === 'scout') {
    drone(46, (_w, h) => {
      const pulse = 0.4 + 0.6 * Math.abs(Math.sin(t * 5 + e.phase));
      ctx.fillStyle = `rgba(255, 84, 84, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, -h * 0.28, 2.6, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (e.kind === 'darter') {
    ctx.rotate(Math.atan2(e.vy || 0, e.vx || -1) - Math.PI);
    drone(42, (w) => {
      ctx.strokeStyle = 'rgba(224, 108, 43, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.55, 0);
      ctx.lineTo(w * 0.95, 0);
      ctx.stroke();
    });
  } else if (e.kind === 'gunner') {
    drone(60, (_w, h) => {
      ctx.fillStyle = '#C7344A';
      ctx.beginPath();
      ctx.arc(-3, h * 0.42, 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (e.fireT < 0.35) {
        ctx.fillStyle = 'rgba(255, 224, 102, 0.9)';
        ctx.beginPath();
        ctx.arc(-3, h * 0.42, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  } else if (e.kind === 'bomber') {
    drone(82, (_w, h) => {
      ctx.fillStyle = '#0F151B';
      ctx.beginPath();
      ctx.arc(0, h * 0.42, 7, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = e.dropT < 0.5 ? '#FF5454' : '#7A2230';
      ctx.beginPath();
      ctx.arc(0, h * 0.42, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (e.kind === 'jetski') {
    const sp = SPRITES.tug;
    if (sp.ready && sp.img) {
      const w = 64,
        h = w * (sp.img.height / sp.img.width);
      ctx.drawImage(sp.img, -w / 2, -h + 18, w, h);
    } else {
      ctx.fillStyle = '#D8DEE5';
      ctx.strokeStyle = '#222C36';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, 4);
      ctx.lineTo(-8, -4);
      ctx.lineTo(14, -4);
      ctx.lineTo(18, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (e.kind === 'patrol') {
    const sp = SPRITES.vessel;
    if (sp.ready && sp.img) {
      const w = 128,
        h = w * (sp.img.height / sp.img.width);
      ctx.drawImage(sp.img, -w / 2, -h + 16, w, h);
    } else {
      ctx.fillStyle = '#5A6B7C';
      ctx.strokeStyle = '#222C36';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-30, 2);
      ctx.lineTo(-20, -8);
      ctx.lineTo(24, -8);
      ctx.lineTo(28, 2);
      ctx.lineTo(22, 12);
      ctx.lineTo(-24, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  if (e.hp < e.maxHp && e.maxHp > 1) {
    ctx.fillStyle = 'rgba(10,16,22,0.6)';
    ctx.fillRect(-14, -e.r - 12, 28, 4);
    ctx.fillStyle = '#9FE870';
    ctx.fillRect(-14, -e.r - 12, 28 * (e.hp / e.maxHp), 4);
  }
  ctx.restore();
}

function drawMonster(
  ctx: CanvasRenderingContext2D,
  g: Game,
  bs: Monster,
): void {
  const sp = SPRITES[bs.key];
  const slope = waterSlope(g, bs.x);
  ctx.save();
  ctx.translate(bs.x, bs.y);
  ctx.rotate(slope * 0.7);
  /* hull foam */
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = '#BFE8FF';
  ctx.beginPath();
  ctx.ellipse(0, 4, bs.w * 0.52, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (sp.ready && sp.img) {
    const w = bs.w,
      h = w * (sp.img.height / sp.img.width);
    ctx.drawImage(sp.img, -w / 2, -h + 16, w, h);
    if (bs.flash > 0) {
      ctx.save();
      ctx.globalAlpha = bs.flash * 0.4;
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -bs.hitH, bs.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#B98F1F';
    ctx.beginPath();
    ctx.arc(0, -bs.hitH, bs.r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  /* menace light */
  const pulse = 0.5 + 0.5 * Math.sin(bs.t * 6);
  ctx.fillStyle = `rgba(255, 84, 84, ${0.35 + 0.65 * pulse})`;
  ctx.beginPath();
  ctx.arc(-bs.w * 0.38, -bs.hitH, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMine(ctx: CanvasRenderingContext2D, m: Mine, t: number): void {
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.fillStyle = '#1C242C';
  ctx.strokeStyle = '#0C1117';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t * 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
    ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const blink = Math.sin(t * 8) > 0;
  ctx.fillStyle = blink ? '#FF5454' : '#5A1620';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const POWERUP_STYLE: Record<
  PowerupKind,
  { bg: string; fg: string; label: string }
> = {
  laser: { bg: '#9FE870', fg: '#11331A', label: 'L' },
  rapid: { bg: '#6FE3FF', fg: '#0A2A38', label: 'R' },
  shield: { bg: '#7FA8FF', fg: '#101F45', label: 'S' },
  repair: { bg: '#FF9DB0', fg: '#451019', label: 'H' },
  missile: { bg: '#FF8C42', fg: '#3A1A05', label: 'M' },
};

/* Whirlpool portal: the warp pipe of the fairway */
function drawPortal(
  ctx: CanvasRenderingContext2D,
  g: Game,
  portal: Portal,
): void {
  const wy = waterY(g, portal.x);
  ctx.save();
  ctx.translate(portal.x, wy);
  const glow = ctx.createRadialGradient(0, 2, 4, 0, 2, 52);
  glow.addColorStop(0, 'rgba(111, 227, 255, 0.5)');
  glow.addColorStop(1, 'rgba(111, 227, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, 2, 52, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(4, 24, 34, 0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 20, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const rr = 14 + i * 12;
    const spin = portal.t * (1.6 - i * 0.3) + i * 2.1;
    ctx.strokeStyle = `rgba(191, 244, 255, ${0.65 - i * 0.16})`;
    ctx.lineWidth = 2.2 - i * 0.4;
    ctx.beginPath();
    ctx.ellipse(0, 2, rr, rr * 0.32, 0, spin, spin + Math.PI * 1.4);
    ctx.stroke();
  }
  const pulse = 0.6 + 0.4 * Math.sin(portal.t * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#BFF4FF';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DIVE ⤵', 0, -22 + Math.sin(portal.t * 2.4) * 3);
  ctx.restore();
}

/* Treasure chest bobbing on the grotto lagoon */
function drawChest(ctx: CanvasRenderingContext2D, g: Game, ch: Chest): void {
  const wy = waterY(g, ch.x);
  ctx.save();
  ctx.translate(ch.x, wy - 10 + Math.sin(ch.t * 2.4) * 2);
  ctx.rotate(waterSlope(g, ch.x) * 0.6);
  if (!ch.opened) {
    const shine = 0.5 + 0.5 * Math.sin(ch.t * 3.2);
    ctx.fillStyle = '#7A4A22';
    ctx.strokeStyle = '#3E2410';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -10, 32, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8F5A2C';
    ctx.beginPath();
    ctx.roundRect(-16, -12, 32, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 210, 63, ${0.6 + shine * 0.4})`;
    ctx.fillRect(-2.5, -8, 5, 12);
    ctx.beginPath();
    ctx.arc(0, -1, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = shine * 0.8;
    ctx.fillStyle = '#FFF0C0';
    ctx.fillRect(-20, -18 + Math.sin(ch.t * 5) * 3, 2, 2);
    ctx.fillRect(18, -14 + Math.cos(ch.t * 4) * 3, 2, 2);
  } else {
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#5A3618';
    ctx.beginPath();
    ctx.roundRect(-16, -6, 32, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#3E2410';
    ctx.beginPath();
    ctx.roundRect(-16, -14, 10, 10, 3);
    ctx.fill();
  }
  ctx.restore();
}

/* Cavern backdrop replacing the open-sea sky while in the grotto */
function drawGrottoBackdrop(ctx: CanvasRenderingContext2D, g: Game): void {
  const t = g.t;
  const sky = ctx.createLinearGradient(0, 0, 0, SEA_Y);
  sky.addColorStop(0, GROTTO_THEME.skyTop);
  sky.addColorStop(0.6, GROTTO_THEME.skyMid);
  sky.addColorStop(1, GROTTO_THEME.horizonGlow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, SEA_Y + 20);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 260 + t * 12) % (W + 240)) - 120;
    const grad = ctx.createLinearGradient(cx, 0, cx + 90, SEA_Y);
    grad.addColorStop(0, 'rgba(120, 240, 210, 0.10)');
    grad.addColorStop(1, 'rgba(120, 240, 210, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx + 70, 0);
    ctx.lineTo(cx + 130 + Math.sin(t + i) * 20, SEA_Y);
    ctx.lineTo(cx + 30 + Math.sin(t + i) * 20, SEA_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(2, 16, 22, 0.92)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x <= W; x += 40) {
    const h1 = 26 + Math.abs(Math.sin(x * 0.71)) * 44;
    ctx.lineTo(x + 20, h1);
    ctx.lineTo(x + 40, 14 + Math.abs(Math.sin(x * 0.37)) * 18);
  }
  ctx.lineTo(W, 0);
  ctx.closePath();
  ctx.fill();
  for (let x = 20; x <= W; x += 80) {
    const h1 = 26 + Math.abs(Math.sin((x - 20) * 0.71)) * 44;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + x));
    ctx.fillStyle = `rgba(150, 255, 230, ${0.35 * tw})`;
    ctx.beginPath();
    ctx.arc(x, h1 + 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* Kelp forest + jellyfish, drawn in the grotto's underwater zone */
function drawGrottoLife(ctx: CanvasRenderingContext2D, g: Game): void {
  const t = g.t;
  for (let i = 0; i < 6; i++) {
    const kx =
      ((((i * 170 - g.dist * 0.9) % (W + 120)) + W + 120) % (W + 120)) - 60;
    const sway = Math.sin(t * 1.1 + i * 1.7) * 16;
    const topY = SEA_Y + 34 + (i % 3) * 12;
    ctx.strokeStyle = 'rgba(31, 169, 140, 0.5)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(kx, H - 12);
    ctx.quadraticCurveTo(kx + sway * 0.4, (H + topY) / 2, kx + sway, topY);
    ctx.stroke();
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.4 + i));
    ctx.fillStyle = `rgba(150, 255, 230, ${0.6 * tw})`;
    ctx.beginPath();
    ctx.arc(kx + sway, topY, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    const range = H - SEA_Y - 50;
    const jy = H - 24 - ((t * 9 + i * 47) % range);
    const jx = 90 + i * 210 + Math.sin(t * 0.8 + i * 2.2) * 26;
    const pulse = 0.85 + 0.15 * Math.sin(t * 3.4 + i);
    ctx.save();
    ctx.translate(jx, jy);
    ctx.scale(pulse, 1);
    ctx.fillStyle = 'rgba(160, 220, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 10, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.3)';
    ctx.lineWidth = 1.4;
    for (const ox of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(ox, 1);
      ctx.quadraticCurveTo(
        ox + Math.sin(t * 4 + i + ox) * 3,
        9,
        ox + Math.sin(t * 3 + ox) * 4,
        16,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Render                                                               */
/* ------------------------------------------------------------------ */
function render(ctx: CanvasRenderingContext2D, g: Game): void {
  const { t } = g;
  const inGrotto = g.realm === 'grotto';
  const TH = inGrotto ? GROTTO_THEME : themeOf(g);

  const sunX = W - 190,
    sunY = SEA_Y - 92;

  if (inGrotto) {
    drawGrottoBackdrop(ctx, g);
  } else {
    /* --- sky --- */
    const sky = ctx.createLinearGradient(0, 0, 0, SEA_Y);
    sky.addColorStop(0, TH.skyTop);
    sky.addColorStop(0.5, TH.skyMid);
    sky.addColorStop(0.86, TH.horizon);
    sky.addColorStop(1, TH.horizonGlow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, SEA_Y + 20);

    /* godrays fanning from the sun */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(sunX, sunY);
    ctx.rotate(t * 0.02);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const len = 260 + Math.sin(t * 0.7 + i) * 40;
      const grad = ctx.createLinearGradient(
        0,
        0,
        Math.cos(a) * len,
        Math.sin(a) * len,
      );
      grad.addColorStop(0, `rgba(${TH.sun}, 0.10)`);
      grad.addColorStop(1, `rgba(${TH.sun}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.08) * len, Math.sin(a - 0.08) * len);
      ctx.lineTo(Math.cos(a + 0.08) * len, Math.sin(a + 0.08) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    /* sun halo + core */
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 170);
    halo.addColorStop(0, `rgba(${TH.sun}, 0.9)`);
    halo.addColorStop(0.25, `rgba(${TH.sun}, 0.4)`);
    halo.addColorStop(1, `rgba(${TH.sun}, 0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 190, sunY - 190, 380, 380);
    ctx.fillStyle = TH.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    /* horizon atmospheric haze band */
    const haze = ctx.createLinearGradient(0, SEA_Y - 70, 0, SEA_Y);
    haze.addColorStop(0, `rgba(${TH.cloud}, 0)`);
    haze.addColorStop(1, `rgba(${TH.cloud}, 0.35)`);
    ctx.fillStyle = haze;
    ctx.fillRect(0, SEA_Y - 70, W, 74);

    /* layered puffy clouds with soft shading */
    for (const c of g.clouds) {
      const puff = (
        dx: number,
        dy: number,
        rw: number,
        rh: number,
        alpha: number,
      ): void => {
        ctx.fillStyle = `rgba(${TH.cloud}, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(c.x + dx, c.y + dy, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      const base = 0.5 + c.depth * 0.5;
      puff(0, 8, c.w * 0.62, 15, base * 0.35); /* shadow underside */
      puff(-c.w * 0.32, 2, c.w * 0.4, 17, base);
      puff(c.w * 0.3, 4, c.w * 0.44, 18, base);
      puff(0, -4, c.w * 0.5, 22, base);
      puff(-c.w * 0.1, -12, c.w * 0.34, 18, base + 0.1); /* lit top */
    }

    /* a few distant birds drifting across */
    ctx.strokeStyle = `rgba(40, 55, 75, 0.5)`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const bx = ((((i * 197 - t * 16) % (W + 60)) + W + 60) % (W + 60)) - 30;
      const by = 70 + ((i * 37) % 120) + Math.sin(t * 0.9 + i) * 6;
      const flap = Math.sin(t * 4 + i * 1.7) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by + flap);
      ctx.quadraticCurveTo(bx, by - 3, bx + 6, by + flap);
      ctx.stroke();
    }

    /* coastline with port town (boss approach) */
    drawCoast(ctx, g, TH);

    for (const ft of g.farTurbines) {
      drawTurbineSide(ctx, ft.x, SEA_Y - 4, ft.s, ft.a, 0.5, TH.farT);
    }

    for (const sb of g.substations) {
      if (sb.x > -260 && sb.x < W + 260) drawSubstation(ctx, g, sb.x, sb.s);
    }

    for (const nt of g.nearTurbines) {
      drawTurbineSide(
        ctx,
        nt.x,
        waterY(g, nt.x) + 4,
        nt.s,
        nt.a,
        1,
        TH.nearT,
        TH.blade,
        TH.nearTAccent,
      );
    }
  }

  /* --- sea --- */
  const seaGrad = ctx.createLinearGradient(0, SEA_Y - 14, 0, H);
  seaGrad.addColorStop(0, TH.seaTop);
  seaGrad.addColorStop(0.35, TH.seaMid);
  seaGrad.addColorStop(1, TH.seaDeep);
  ctx.fillStyle = seaGrad;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 12) ctx.lineTo(x, waterY(g, x));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = `rgba(${TH.crest}, 0.7)`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 12) {
    const y = waterY(g, x);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  /* sun-glitter: bright specular dashes tracking under the sun */
  if (!inGrotto) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) {
      const gx = sunX + Math.sin(i * 12.9) * 150;
      if (gx < 0 || gx > W) continue;
      const depth = (i % 10) / 10;
      const gy = SEA_Y + 6 + depth * 90;
      const tw = Math.abs(Math.sin(t * 3 + i * 1.3));
      const gw = (10 - depth * 8) * (0.4 + tw * 0.6);
      ctx.globalAlpha = (1 - depth) * 0.5 * tw;
      ctx.fillStyle = TH.sunCore;
      ctx.fillRect(gx - gw / 2, gy, gw, 1.6);
    }
    ctx.restore();

    for (const nt of g.nearTurbines) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#BFE8FF';
      ctx.beginPath();
      ctx.ellipse(
        nt.x,
        waterY(g, nt.x) + 2,
        13 * nt.s + Math.sin(t * 2 + nt.x) * 2,
        3.5,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }
  }

  /* underwater: light shafts, glints, glow */
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#7FD4E8';
  for (let i = 0; i < 5; i++) {
    const lx = ((i * 220 + t * 18) % (W + 200)) - 100;
    ctx.beginPath();
    ctx.moveTo(lx, SEA_Y + 6);
    ctx.lineTo(lx + 70, SEA_Y + 6);
    ctx.lineTo(lx + 25, H);
    ctx.lineTo(lx - 45, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(190, 230, 250, 0.1)';
  for (let i = 0; i < 14; i++) {
    const bx = ((((i * 167 - t * 35) % (W + 40)) + W + 40) % (W + 40)) - 20;
    const by = SEA_Y + 28 + ((i * 53) % (H - SEA_Y - 40));
    ctx.fillRect(bx, by + Math.sin(t + i) * 4, 2.5, 2.5);
  }

  const glowX = W * 0.3 + Math.sin(t * 0.18) * 60;
  const glow = ctx.createRadialGradient(
    glowX,
    SEA_Y + 64,
    8,
    glowX,
    SEA_Y + 64,
    130,
  );
  glow.addColorStop(0, 'rgba(40, 180, 170, 0.10)');
  glow.addColorStop(1, 'rgba(40, 180, 170, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(glowX - 130, SEA_Y, 260, H - SEA_Y);

  /* jacket foundations with lights — or the grotto's living forest */
  if (inGrotto) {
    drawGrottoLife(ctx, g);
  } else {
    for (const nt of g.nearTurbines) {
      if (nt.x < -60 || nt.x > W + 60) continue;
      drawJacket(ctx, g, nt.x, waterY(g, nt.x) + 4, 8 * nt.s);
    }
    for (const sb of g.substations) {
      if (sb.x < -200 || sb.x > W + 200) continue;
      drawJacket(ctx, g, sb.x, SEA_Y + 8, 56 * sb.s);
    }
  }

  /* bubbles off the foundations */
  ctx.strokeStyle = 'rgba(190, 230, 250, 0.3)';
  ctx.lineWidth = 1;
  for (const nt of g.nearTurbines) {
    if (nt.x < -20 || nt.x > W + 20) continue;
    const wy = waterY(g, nt.x);
    for (let k = 0; k < 3; k++) {
      const span = H - wy - 26;
      const by = H - 18 - ((t * 26 + k * 47 + nt.x * 3.7) % span);
      const bx = nt.x + Math.sin(t * 2 + k * 2.1 + nt.x) * 6;
      ctx.beginPath();
      ctx.arc(bx, by, 1.4 + (k % 3) * 0.7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /* fish, drifting through the park */
  for (const f of g.fish) {
    ctx.save();
    ctx.translate(f.x, f.y + Math.sin(t * 3 + f.ph) * 3);
    ctx.scale(f.s, f.s);
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#16384E';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(15, -4 + Math.sin(t * 9 + f.ph) * 1.6);
    ctx.lineTo(15, 4 + Math.sin(t * 9 + f.ph) * 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* seabed */
  ctx.fillStyle = 'rgba(3, 9, 15, 0.9)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) {
    ctx.lineTo(x, H - 12 + Math.sin((x + g.dist) * 0.022) * 5);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  const bedCell = 170;
  const c0 = Math.floor(g.dist / bedCell);
  for (let i = c0 - 1; i < c0 + W / bedCell + 2; i++) {
    const hsh = Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;
    if (hsh < 0.45) continue;
    const rx = i * bedCell - g.dist + hsh * 90;
    ctx.beginPath();
    ctx.ellipse(rx, H - 11, 14 + hsh * 14, 6 + hsh * 5, 0, Math.PI, 0);
    ctx.fill();
  }

  /* water particles */
  for (const pt of g.particles) {
    if (pt.type !== 'foam' && pt.type !== 'splat' && pt.type !== 'bub')
      continue;
    const a = Math.max(0, pt.life / pt.maxLife);
    if (pt.type === 'splat') {
      ctx.globalAlpha = a * 0.7;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, pt.r, pt.r * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.type === 'bub') {
      ctx.globalAlpha = a * 0.6;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  /* energy cells — golden pearls in the grotto (two-pass glow, no shadowBlur) */
  for (const c of g.cells) {
    const cy = c.surface
      ? waterY(g, c.x) - c.yOff
      : SEA_Y - c.yOff + Math.sin(c.t * 2.2) * 3;
    const pulse = 0.85 + 0.15 * Math.sin(c.t * 5);
    const gold = c.value > 5;
    ctx.save();
    ctx.translate(c.x, cy);
    ctx.fillStyle = gold
      ? 'rgba(255, 210, 63, 0.3)'
      : 'rgba(159, 232, 112, 0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 11 * pulse, 0, Math.PI * 2);
    ctx.fill();
    if (gold) {
      ctx.fillStyle = '#FFD23F';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF6DA';
      ctx.beginPath();
      ctx.arc(-2, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#9FE870';
      ctx.fillRect(-6 * pulse, -6 * pulse, 12 * pulse, 12 * pulse);
      ctx.fillStyle = '#E8FFD0';
      ctx.fillRect(-2.5, -2.5, 5, 5);
    }
    ctx.restore();
  }

  /* pickups, mines, surface enemies, the monster */
  for (const u of g.powerups) {
    const st = POWERUP_STYLE[u.kind];
    ctx.save();
    ctx.translate(u.x, u.y);
    if (!u.floating) {
      ctx.strokeStyle = 'rgba(232, 238, 244, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -22, 12, Math.PI, 0);
      ctx.moveTo(-12, -22);
      ctx.lineTo(-7, -12);
      ctx.moveTo(12, -22);
      ctx.lineTo(7, -12);
      ctx.stroke();
    }
    ctx.rotate(Math.sin(u.t * 2) * 0.15);
    ctx.shadowColor = st.bg;
    ctx.shadowBlur = 10;
    ctx.fillStyle = st.bg;
    ctx.beginPath();
    ctx.roundRect(-11, -11, 22, 22, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = st.fg;
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.label, 0, 1);
    ctx.restore();
  }

  if (g.portal && !inGrotto) drawPortal(ctx, g, g.portal);
  for (const ch of g.chests) drawChest(ctx, g, ch);
  for (const m of g.mines) drawMine(ctx, m, t + m.x * 0.05);
  for (const e of g.enemies) if (e.surface) drawEnemy(ctx, e, t);
  if (g.boss) drawMonster(ctx, g, g.boss);

  /* --- player --- */
  const p = g.player;
  {
    const slope = waterSlope(g, p.x);
    const dying = g.over;
    const capsize = dying ? Math.min(1, g.deathT / 1.15) : 0;
    const fade = dying ? Math.max(0, 1 - Math.max(0, g.deathT - 1.0) / 0.7) : 1;
    const drawY = p.y + p.depth + (dying ? g.deathT * 30 : 0);
    const tilt = dying
      ? slope + capsize * Math.PI
      : (p.airborne ? p.vy * 0.0002 : slope * 0.8) +
        (p.vx / PLAYER.SPEED) * 0.06;
    const blink = !dying && p.invuln > 0 && Math.floor(t * 14) % 2 === 0;
    const submerged = p.depth > 6;

    if (!p.airborne && !submerged && !dying) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#BFE8FF';
      ctx.beginPath();
      ctx.ellipse(
        p.x,
        p.y + 3,
        38 + Math.sin(t * 3) * 3,
        5,
        slope,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }

    /* LIDAR scan: full ring in open water, forward sweep during the duel */
    if (!submerged && !dying) {
      const scan = (p.scanT % 1.8) / 1.8;
      ctx.save();
      ctx.globalAlpha = (1 - scan) * 0.35;
      ctx.strokeStyle = '#9FE870';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (g.boss) {
        ctx.arc(p.x + 10, drawY - 56, 8 + scan * 56, -0.5, 0.5);
      } else {
        ctx.arc(
          p.x,
          drawY - PLAYER.TIP_OFFSET + 6,
          8 + scan * 44,
          0,
          Math.PI * 2,
        );
      }
      ctx.stroke();
      ctx.restore();
    }

    if (!blink && fade > 0) {
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, drawY);
      ctx.rotate(tilt);
      const buoySprite = SPRITES.buoy;
      if (buoySprite.ready && buoySprite.img) {
        ctx.drawImage(
          buoySprite.img,
          -PLAYER.W / 2,
          -PLAYER.H + 14,
          PLAYER.W,
          PLAYER.H,
        );
      } else {
        ctx.fillStyle = '#F2D22E';
        ctx.beginPath();
        ctx.arc(0, -26, 28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (!submerged && !dying && p.fireCd > (p.rapid > 0 ? 0.07 : 0.16)) {
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.shadowColor = '#9FE870';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#D4FF9A';
      ctx.beginPath();
      if (g.boss) ctx.arc(p.x + 10, drawY - 56, 5, 0, Math.PI * 2);
      else ctx.arc(p.x, drawY - PLAYER.TIP_OFFSET, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!dying && p.shield > 0) {
      const sFade = Math.min(1, p.shield / 1.2);
      ctx.save();
      ctx.globalAlpha = 0.35 * sFade + 0.1 * Math.sin(t * 8);
      ctx.strokeStyle = '#6FE3FF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, drawY - 36, 50, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.08 * sFade;
      ctx.fillStyle = '#6FE3FF';
      ctx.fill();
      ctx.restore();
    }
  }

  /* front water sheet */
  ctx.save();
  ctx.fillStyle = 'rgba(8, 26, 43, 0.4)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 12) ctx.lineTo(x, waterY(g, x) + 7);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  /* missiles: little rockets on ballistic arcs */
  for (const ms of g.missiles) {
    ctx.save();
    ctx.translate(ms.x, ms.y);
    ctx.rotate(Math.atan2(ms.vy, ms.vx));
    ctx.fillStyle = 'rgba(255, 210, 63, 0.5)'; /* exhaust glow */
    ctx.beginPath();
    ctx.ellipse(-11, 0, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#D8DEE5'; /* body */
    ctx.beginPath();
    ctx.roundRect(-9, -3, 16, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#FF5454'; /* nose */
    ctx.beginPath();
    ctx.moveTo(7, -3);
    ctx.lineTo(12, 0);
    ctx.lineTo(7, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5A6B7C'; /* fins */
    ctx.beginPath();
    ctx.moveTo(-9, -3);
    ctx.lineTo(-13, -6);
    ctx.lineTo(-9, 0);
    ctx.moveTo(-9, 3);
    ctx.lineTo(-13, 6);
    ctx.lineTo(-9, 0);
    ctx.fill();
    ctx.restore();
  }

  /* bolts: two-pass glow (shadowBlur here is a frame-rate killer) */
  for (const b of g.bolts) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
    ctx.fillStyle = 'rgba(159, 232, 112, 0.35)';
    ctx.fillRect(-b.w / 2 - 3, -17, b.w + 6, 28);
    ctx.fillStyle = '#D4FF9A';
    ctx.fillRect(-b.w / 2, -14, b.w, 22);
    ctx.restore();
  }

  /* aerial layer */
  for (const e of g.enemies) {
    if (e.surface) continue;
    const wy = waterY(g, e.x);
    const dist = Math.max(0.25, 1 - (wy - e.y) / 420);
    ctx.save();
    ctx.globalAlpha = 0.14 * dist;
    ctx.fillStyle = '#02090F';
    ctx.beginPath();
    ctx.ellipse(e.x, wy + 2, e.r * (0.6 + dist * 0.5), 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const e of g.enemies) if (!e.surface) drawEnemy(ctx, e, t);

  /* enemy bullets: two-pass glow */
  for (const b of g.enemyBullets) {
    ctx.fillStyle = b.skim
      ? 'rgba(255, 84, 84, 0.3)'
      : 'rgba(255, 140, 66, 0.3)';
    ctx.beginPath();
    if (b.skim) ctx.ellipse(b.x, b.y, 13, 6, 0, 0, Math.PI * 2);
    else ctx.arc(b.x, b.y, (b.grav ? 5.5 : 4) + 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.skim ? '#FF7B6B' : '#FFB347';
    ctx.beginPath();
    if (b.skim) ctx.ellipse(b.x, b.y, 9, 3.5, 0, 0, Math.PI * 2);
    else ctx.arc(b.x, b.y, b.grav ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fill();
  }

  /* sparks, score text */
  for (const pt of g.particles) {
    if (pt.type === 'foam' || pt.type === 'splat' || pt.type === 'bub')
      continue;
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    if (pt.type === 'text') {
      ctx.fillStyle = pt.color;
      ctx.font = `bold ${pt.size}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(pt.str, pt.x, pt.y);
    } else {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
  }
  ctx.globalAlpha = 1;

  /* damage flash + low-HP heartbeat vignette */
  const lowHp = g.player.hp > 0 && g.player.hp <= 2 && !g.over;
  const vig = g.hurtFlash * 0.4 + (lowHp ? 0.1 + 0.06 * Math.sin(t * 5) : 0);
  if (vig > 0.01) {
    const vgrad = ctx.createRadialGradient(
      W / 2,
      H / 2,
      H * 0.35,
      W / 2,
      H / 2,
      H * 0.78,
    );
    vgrad.addColorStop(0, 'rgba(200, 30, 30, 0)');
    vgrad.addColorStop(1, `rgba(200, 30, 30, ${vig})`);
    ctx.fillStyle = vgrad;
    ctx.fillRect(0, 0, W, H);
  }

  /* monster HP bar */
  if (g.boss) {
    ctx.fillStyle = 'rgba(8, 14, 20, 0.7)';
    ctx.fillRect(W / 2 - 160, 16, 320, 12);
    ctx.fillStyle = '#FF5454';
    ctx.fillRect(
      W / 2 - 158,
      18,
      316 * Math.max(0, g.boss.hp / g.boss.maxHp),
      8,
    );
    ctx.fillStyle = '#E8EEF4';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(g.boss.name, W / 2, 12);
  }

  /* grotto countdown */
  if (inGrotto && !g.over) {
    const frac = Math.max(0, g.grottoT / GROTTO_TIME);
    ctx.fillStyle = 'rgba(4, 24, 30, 0.7)';
    ctx.fillRect(W / 2 - 130, 14, 260, 12);
    ctx.fillStyle = g.grottoT < 3 ? '#FF8C42' : '#7FE3D0';
    ctx.fillRect(W / 2 - 128, 16, 256 * frac, 8);
    ctx.fillStyle = '#BFFFEF';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('✦ THE GROTTO ✦', W / 2, 11);
    if (g.grottoT < 3 && Math.floor(t * 4) % 2 === 0) {
      ctx.fillStyle = '#FF8C42';
      ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.fillText('THE CURRENT IS PULLING YOU BACK…', W / 2, 42);
    }
  }

  /* warp transition: spiral wipe with a flash at the swap */
  if (g.warpT > 0) {
    const q = 1 - g.warpT / WARP_TIME;
    const swirl = Math.sin(q * Math.PI);
    ctx.save();
    ctx.globalAlpha = swirl * 0.75;
    ctx.fillStyle = '#062C38';
    ctx.fillRect(0, 0, W, H);
    ctx.translate(g.player.x, g.player.y - 30);
    ctx.rotate(q * 9);
    ctx.strokeStyle = 'rgba(127, 227, 208, 0.8)';
    ctx.lineWidth = 5;
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath();
      const base = (arm / 4) * Math.PI * 2;
      for (let rr = 12; rr < 640; rr += 14) {
        const a = base + rr * 0.012;
        const sx = Math.cos(a) * rr,
          sy = Math.sin(a) * rr;
        if (rr === 12) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.restore();
    const flash = Math.max(0, 1 - Math.abs(q - (1 - WARP_MID)) * 5);
    if (flash > 0) {
      ctx.globalAlpha = flash;
      ctx.fillStyle = '#EAFFF8';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }

  /* banners */
  if (g.waveState === 'intro' && !g.over && g.wave > 0 && !inGrotto) {
    const a = Math.min(1, g.waveTimer / 0.5);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px ui-monospace, monospace';
    if (g.bossPending) {
      ctx.fillStyle = '#FF5454';
      ctx.fillText(`⚠ ${monsterOf(g).name} ⚠`, W / 2, 190);
      ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.fillStyle = '#E8EEF4';
      ctx.fillText('LIDAR SWITCHING TO HORIZONTAL SCAN', W / 2, 214);
    } else if (g.waveInLevel === 1) {
      ctx.fillStyle = '#FFE066';
      ctx.fillText(`LEVEL ${g.level}`, W / 2, 184);
      ctx.font = 'bold 16px ui-monospace, monospace';
      ctx.fillStyle = '#E8EEF4';
      ctx.fillText(`— ${themeOf(g).name} —`, W / 2, 210);
    } else {
      ctx.fillStyle = '#FFE066';
      ctx.fillText(`WAVE ${g.waveInLevel}`, W / 2, 190);
    }
    ctx.globalAlpha = 1;
  }
}

/* ------------------------------------------------------------------ */
/* Persistence: artifact storage, then localStorage, then memory only   */
/* ------------------------------------------------------------------ */
const STORAGE_KEY = 'buoy-defender:v1';

function isPersistedSave(v: unknown): v is PersistedSave {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.hi === 'number' &&
    typeof r.checkpoint === 'number' &&
    typeof r.checkpointScore === 'number'
  );
}

async function loadSave(): Promise<PersistedSave | null> {
  try {
    if (typeof window !== 'undefined' && window.storage) {
      const res = await window.storage.get(STORAGE_KEY);
      if (res) {
        const parsed = JSON.parse(res.value);
        if (isPersistedSave(parsed)) return parsed;
      }
      return null;
    }
  } catch {
    /* fall through to the next backend */
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isPersistedSave(parsed)) return parsed;
    }
  } catch {
    /* storage unavailable: session stays in-memory */
  }
  return null;
}

async function persistSave(save: PersistedSave): Promise<void> {
  const payload = JSON.stringify(save);
  try {
    if (typeof window !== 'undefined' && window.storage) {
      await window.storage.set(STORAGE_KEY, payload);
      return;
    }
  } catch {
    /* fall through */
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, payload);
  } catch {
    /* non-fatal: high score simply won't survive the session */
  }
}

const INITIAL_HUD: HudState = {
  missiles: MISSILE.START,
  score: 0,
  hi: 0,
  level: 1,
  waveInLevel: 1,
  hp: PLAYER.MAX_HP,
  laser: 1,
  rapid: 0,
  shield: 0,
  diveCd: 0,
  combo: 1,
  comboT: 0,
};

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */
export function BuoyDefender() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const inputRef = useRef<InputState>({
    keys: new Set<string>(),
    pointerX: null,
    jumpBuf: 0,
    diveBuf: 0,
    missileBuf: 0,
  });
  const audioRef = useRef<AudioEngine | null>(null);
  const hiRef = useRef(0);
  const bgRef = useRef<Game | null>(null);
  const rafRef = useRef(0);
  const saveRef = useRef<PersistedSave>({
    hi: 0,
    checkpoint: 1,
    checkpointScore: 0,
  });
  const hudRef = useRef<HudState>(INITIAL_HUD);

  const [screen, setScreenState] = useState<Screen>('start');
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [hasSave, setHasSave] = useState(false);
  const [saveSnapshot, setSaveSnapshot] = useState<PersistedSave>({
    hi: 0,
    checkpoint: 1,
    checkpointScore: 0,
  });
  const [gameOverSummary, setGameOverSummary] = useState<{
    score: number;
    hi: number;
    level: number;
    themeName: string;
    checkpoint: { level: number; score: number };
  }>({
    score: 0,
    hi: 0,
    level: 1,
    themeName: THEMES[0].name,
    checkpoint: { level: 1, score: 0 },
  });
  const [muted, setMuted] = useState(false);
  const screenRef = useRef<Screen>(screen);
  const setScreen = (next: Screen): void => {
    screenRef.current = next;
    setScreenState(next);
  };

  useEffect(() => {
    loadSprites();
    audioRef.current = createAudio();
    let alive = true;
    void loadSave().then((s) => {
      if (!alive || !s) return;
      saveRef.current = s;
      hiRef.current = Math.max(hiRef.current, s.hi);
      setSaveSnapshot(s);
      if (s.checkpoint > 1 || s.hi > 0) setHasSave(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  /* main loop */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let last = performance.now();
    let hudAcc = 0;

    const frame = (now: number): void => {
      rafRef.current = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;
      const g = gameRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (!g) {
        if (!bgRef.current) bgRef.current = makeGame(0);
        const bg = bgRef.current;
        updateWorld(bg, dt);
        const bp = bg.player;
        bp.scanT += dt;
        bp.y += (waterY(bg, bp.x) - bp.y) * Math.min(1, dt * 14);
        bp.wakeT -= dt;
        if (bp.wakeT <= 0) {
          bp.wakeT = 0.05;
          foam(bg, bp.x - 34, waterY(bg, bp.x) + 2, -80);
        }
        render(ctx, bg);
        return;
      }

      const playing = screenRef.current === 'playing';
      const audio = audioRef.current;
      if ((playing || g.over) && !g.paused && audio) {
        update(g, dt, inputRef.current, audio);
      }

      if (g.shake > 0) {
        ctx.translate(
          (Math.random() - 0.5) * g.shake,
          (Math.random() - 0.5) * g.shake,
        );
      }
      render(ctx, g);

      if (g.over && g.deathT > 1.7 && screenRef.current === 'playing') {
        hiRef.current = g.hi;
        const sv = saveRef.current;
        const checkpoint =
          g.checkpoint >= sv.checkpoint
            ? { level: g.checkpoint, score: g.checkpointScore }
            : { level: sv.checkpoint, score: sv.checkpointScore };
        setGameOverSummary({
          score: g.score,
          hi: g.hi,
          level: g.level,
          themeName: themeOf(g).name,
          checkpoint,
        });
        setScreen('over');
      }

      hudAcc += dt;
      if (hudAcc > 0.12 && playing) {
        hudAcc = 0;
        const next: HudState = {
          score: g.score,
          hi: g.hi,
          level: g.level,
          waveInLevel: g.waveInLevel,
          hp: g.player.hp,
          laser: g.player.laser,
          rapid: Math.ceil(g.player.rapid),
          shield: Math.ceil(g.player.shield),
          diveCd: Math.ceil(g.player.diveCd * 10) / 10,
          combo: g.combo,
          comboT: Math.ceil(g.comboT * 4) / 4,
          missiles: g.player.missiles,
        };
        const prev = hudRef.current;
        const changed =
          next.score !== prev.score ||
          next.hi !== prev.hi ||
          next.level !== prev.level ||
          next.waveInLevel !== prev.waveInLevel ||
          next.hp !== prev.hp ||
          next.laser !== prev.laser ||
          next.rapid !== prev.rapid ||
          next.shield !== prev.shield ||
          next.diveCd !== prev.diveCd ||
          next.combo !== prev.combo ||
          next.comboT !== prev.comboT ||
          next.missiles !== prev.missiles;
        if (changed) {
          hudRef.current = next;
          setHud(next);
        }
        /* persist progress the moment it advances */
        const sv = saveRef.current;
        if (g.hi > sv.hi || g.checkpoint > sv.checkpoint) {
          saveRef.current = {
            hi: Math.max(sv.hi, g.hi),
            checkpoint: Math.max(sv.checkpoint, g.checkpoint),
            checkpointScore:
              g.checkpoint > sv.checkpoint
                ? g.checkpointScore
                : sv.checkpointScore,
          };
          setSaveSnapshot(saveRef.current);
          void persistSave(saveRef.current);
        }
      }
    };
    rafRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const setPaused = (v: boolean): void => {
    const g = gameRef.current;
    if (!g || g.over) return;
    g.paused = v;
    setScreen(v ? 'paused' : 'playing');
  };
  const togglePause = (): void => {
    const g = gameRef.current;
    if (!g || g.over) return;
    setPaused(!g.paused);
  };
  const toggleMute = (): void => {
    setMuted((m) => {
      audioRef.current?.setMuted(!m);
      return !m;
    });
  };

  const bestCheckpoint = (): { level: number; score: number } => {
    const live = gameRef.current;
    const liveCp = live ? live.checkpoint : 1;
    return liveCp >= saveRef.current.checkpoint
      ? { level: liveCp, score: live ? live.checkpointScore : 0 }
      : {
          level: saveRef.current.checkpoint,
          score: saveRef.current.checkpointScore,
        };
  };

  const start = (fromCheckpoint = false): void => {
    audioRef.current?.ensure();
    const cp = fromCheckpoint ? bestCheckpoint() : { level: 1, score: 0 };
    gameRef.current = makeGame(hiRef.current, cp.level, cp.score);
    const next: HudState = {
      ...INITIAL_HUD,
      score: cp.score,
      hi: hiRef.current,
      level: cp.level,
    };
    hudRef.current = next;
    setHud(next);
    setScreen('playing');
  };

  /* dev-only handle for the trailer capture script (intro/tools); stripped from prod builds */
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__bd = {
      gameRef,
      inputRef,
      start: () => start(false),
      spawnEnemy,
      spawnMonster,
      dropPowerup,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const quitToTitle = (): void => {
    const g = gameRef.current;
    if (g) {
      hiRef.current = Math.max(hiRef.current, g.hi, g.score);
      const sv = saveRef.current;
      saveRef.current = {
        hi: Math.max(sv.hi, hiRef.current),
        checkpoint: Math.max(sv.checkpoint, g.checkpoint),
        checkpointScore:
          g.checkpoint > sv.checkpoint ? g.checkpointScore : sv.checkpointScore,
      };
      setSaveSnapshot(saveRef.current);
      void persistSave(saveRef.current);
      if (saveRef.current.checkpoint > 1 || saveRef.current.hi > 0)
        setHasSave(true);
    }
    gameRef.current = null;
    setScreen('start');
  };

  /* keyboard */
  useEffect(() => {
    const down = (e: KeyboardEvent): void => {
      if (
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(
          e.code,
        )
      )
        e.preventDefault();
      inputRef.current.keys.add(e.code);
      if (e.code === 'KeyM') toggleMute();
      if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (screenRef.current === 'playing' && !e.repeat)
          inputRef.current.jumpBuf = 0.12;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (screenRef.current === 'playing' && !e.repeat)
          inputRef.current.diveBuf = 0.15;
      }
      if (e.code === 'KeyF') {
        if (screenRef.current === 'playing' && !e.repeat)
          inputRef.current.missileBuf = 0.15;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (screenRef.current === 'start') start(false);
        else if (screenRef.current === 'over') {
          const g = gameRef.current;
          start(!!(g && g.checkpoint > 1));
        }
      }
    };
    const up = (e: KeyboardEvent): void => {
      inputRef.current.keys.delete(e.code);
    };
    const blur = (): void => {
      if (screenRef.current === 'playing') setPaused(true);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  /* pointer */
  const pointerX = (e: ReactPointerEvent<HTMLCanvasElement>): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * W;
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    e.currentTarget.setPointerCapture(e.pointerId);
    inputRef.current.pointerX = pointerX(e);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (inputRef.current.pointerX !== null)
      inputRef.current.pointerX = pointerX(e);
  };
  const onPointerUp = (): void => {
    inputRef.current.pointerX = null;
  };
  const hop = (): void => {
    if (screenRef.current === 'playing') inputRef.current.jumpBuf = 0.12;
  };
  const dive = (): void => {
    if (screenRef.current === 'playing') inputRef.current.diveBuf = 0.15;
  };
  const fireMissile = (): void => {
    if (screenRef.current === 'playing') inputRef.current.missileBuf = 0.15;
  };

  const overlayBtn: CSSProperties = {
    background: '#F2D22E',
    color: '#10202E',
    border: 'none',
    padding: '12px 34px',
    fontFamily: 'ui-monospace, monospace',
    fontWeight: 700,
    fontSize: 16,
    letterSpacing: '0.08em',
    cursor: 'pointer',
    borderRadius: 6,
    boxShadow: '0 4px 0 #A8901C',
  };

  const ghostBtn: CSSProperties = {
    ...overlayBtn,
    padding: '4px 10px',
    fontSize: 11,
    boxShadow: 'none',
    background: 'rgba(232,238,244,0.12)',
    color: '#E8EEF4',
  };

  const overlay = (children: ReactNode) => (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        background: 'rgba(6, 12, 20, 0.78)',
        backdropFilter: 'blur(2px)',
        fontFamily: 'ui-monospace, monospace',
        color: '#E8EEF4',
        textAlign: 'center',
        padding: 24,
      }}
    >
      {children}
    </div>
  );

  const diveReady = hud.diveCd <= 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        minHeight: 360,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#04090F',
        padding: 8,
      }}
    >
      <div
        style={{
          position: 'relative',
          aspectRatio: `${W} / ${H}`,
          width: '100%',
          maxWidth: `calc(96vh * ${W / H})`,
          maxHeight: '96vh',
          boxShadow: '0 0 40px rgba(159, 232, 112, 0.08), 0 0 0 1px #15222E',
          borderRadius: 8,
          overflow: 'hidden',
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            touchAction: 'none',
            cursor: 'crosshair',
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />

        {/* HUD */}
        {(screen === 'playing' || screen === 'paused') && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              fontFamily: 'ui-monospace, monospace',
              color: '#E8EEF4',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 10,
                left: 12,
                fontSize: 13,
                lineHeight: 1.5,
                textShadow: '0 1px 2px #000',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 17, color: '#FFE066' }}>
                {hud.score.toLocaleString()}
              </div>
              <div style={{ opacity: 0.65, fontSize: 11 }}>
                HI {Math.max(hud.hi, hud.score).toLocaleString()}
              </div>
              {hud.combo > 1 && (
                <div style={{ marginTop: 4 }}>
                  <span
                    style={{ color: '#FF8C42', fontWeight: 700, fontSize: 14 }}
                  >
                    x{hud.combo} COMBO
                  </span>
                  <div
                    style={{
                      width: 64,
                      height: 3,
                      background: 'rgba(255,140,66,0.2)',
                      borderRadius: 2,
                      marginTop: 2,
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(100, (hud.comboT / 4) * 100)}%`,
                        height: '100%',
                        background: '#FF8C42',
                        borderRadius: 2,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
            <div
              style={{
                position: 'absolute',
                top: 10,
                right: 12,
                textAlign: 'right',
                fontSize: 11,
                textShadow: '0 1px 2px #000',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14 }}>
                LV {hud.level} · WAVE {hud.waveInLevel}/{WAVES_PER_LEVEL}
              </div>
              <div
                style={{
                  marginTop: 4,
                  display: 'flex',
                  gap: 3,
                  justifyContent: 'flex-end',
                }}
              >
                {Array.from({ length: 4 }, (_, i) => (
                  <span
                    key={i}
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 2,
                      display: 'inline-block',
                      background:
                        i < hud.laser ? '#9FE870' : 'rgba(159,232,112,0.18)',
                    }}
                  />
                ))}
              </div>
              {hud.rapid > 0 && (
                <div style={{ color: '#6FE3FF', marginTop: 3 }}>
                  RAPID {hud.rapid}s
                </div>
              )}
              {hud.shield > 0 && (
                <div style={{ color: '#7FA8FF', marginTop: 3 }}>
                  SHIELD {hud.shield}s
                </div>
              )}
            </div>
            <div
              style={{
                position: 'absolute',
                bottom: 10,
                left: 12,
                display: 'flex',
                gap: 4,
                alignItems: 'center',
              }}
            >
              {Array.from({ length: PLAYER.MAX_HP }, (_, i) => (
                <span
                  key={i}
                  style={{
                    width: 18,
                    height: 8,
                    borderRadius: 2,
                    background:
                      i < hud.hp
                        ? hud.hp <= 2
                          ? '#FF5454'
                          : '#F2D22E'
                        : 'rgba(242,210,46,0.15)',
                    boxShadow:
                      i < hud.hp ? '0 0 6px rgba(242,210,46,0.5)' : 'none',
                  }}
                />
              ))}
              <span style={{ width: 10 }} />
              {Array.from({ length: MISSILE.MAX }, (_, i) => (
                <span
                  key={`ms-${i}`}
                  style={{
                    width: 7,
                    height: 12,
                    borderRadius: '3px 3px 1px 1px',
                    background:
                      i < hud.missiles ? '#FF8C42' : 'rgba(255,140,66,0.18)',
                    boxShadow:
                      i < hud.missiles
                        ? '0 0 5px rgba(255,140,66,0.5)'
                        : 'none',
                  }}
                />
              ))}
            </div>
            <div
              style={{
                position: 'absolute',
                bottom: 8,
                right: 12,
                display: 'flex',
                gap: 8,
                alignItems: 'center',
                pointerEvents: 'auto',
              }}
            >
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  fireMissile();
                }}
                style={{
                  ...overlayBtn,
                  padding: '10px 16px',
                  fontSize: 13,
                  borderRadius: 999,
                  background:
                    hud.missiles > 0 ? '#FF8C42' : 'rgba(255,140,66,0.22)',
                  color: hud.missiles > 0 ? '#3A1A05' : 'rgba(232,238,244,0.5)',
                  boxShadow: hud.missiles > 0 ? '0 4px 0 #A8551C' : 'none',
                }}
              >
                MISSILE
              </button>
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dive();
                }}
                style={{
                  ...overlayBtn,
                  padding: '10px 18px',
                  fontSize: 13,
                  borderRadius: 999,
                  background: diveReady ? '#6FE3FF' : 'rgba(111,227,255,0.25)',
                  color: diveReady ? '#0A2A38' : 'rgba(232,238,244,0.5)',
                  boxShadow: diveReady ? '0 4px 0 #3A8FA8' : 'none',
                }}
              >
                DIVE
              </button>
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  hop();
                }}
                style={{
                  ...overlayBtn,
                  padding: '10px 20px',
                  fontSize: 13,
                  borderRadius: 999,
                }}
              >
                HOP
              </button>
              <button onClick={toggleMute} style={ghostBtn}>
                {muted ? 'SOUND OFF' : 'SOUND ON'}
              </button>
              <button onClick={togglePause} style={ghostBtn}>
                {screen === 'paused' ? 'RESUME' : 'PAUSE'}
              </button>
            </div>
          </div>
        )}

        {/* START */}
        {screen === 'start' &&
          overlay(
            <>
              <div
                style={{
                  fontSize: 12,
                  letterSpacing: '0.35em',
                  color: '#9FE870',
                }}
              >
                WORLD TOUR · OFFSHORE WIND PARKS
              </div>
              <h1
                style={{
                  margin: 0,
                  fontSize: 36,
                  lineHeight: 1.1,
                  color: '#F2D22E',
                  textShadow: '0 3px 0 #6B5A0D',
                }}
              >
                BUOY DEFENDER
              </h1>
              <p
                style={{
                  maxWidth: 480,
                  fontSize: 13,
                  lineHeight: 1.6,
                  opacity: 0.85,
                  margin: 0,
                }}
              >
                Survey the world's wind parks, sea by sea.{' '}
                <span style={{ color: '#9FE870' }}>Lase the sky</span>,{' '}
                <span style={{ color: '#FFE066' }}>hop and stomp the sea</span>,
                and <span style={{ color: '#6FE3FF' }}>dive</span> under what
                you can't dodge. At the end of every level a rival buoy squats
                off the port — close in, and your LIDAR swings horizontal for
                the duel.
              </p>
              <div style={{ fontSize: 12, opacity: 0.65, lineHeight: 1.8 }}>
                ← → steer · ↑/Space hop · ↓/S dive · drag + buttons on touch
                <br />
                double-tap hop for a mid-air jump · F fires a ballistic missile
                <br />
                stomp rivals, never mines · P pause · M mute
                <br />
                <span style={{ color: '#7FE3D0', opacity: 0.8 }}>
                  sailors whisper of whirlpools that lead somewhere wonderful…
                </span>
              </div>
              {hasSave && saveSnapshot.checkpoint > 1 ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    alignItems: 'center',
                  }}
                >
                  <button style={overlayBtn} onClick={() => start(true)}>
                    CONTINUE · LEVEL {saveSnapshot.checkpoint} (
                    {
                      THEMES[(saveSnapshot.checkpoint - 1) % THEMES.length]
                        .name
                    }
                    )
                  </button>
                  <button
                    style={{
                      ...overlayBtn,
                      background: 'rgba(232,238,244,0.12)',
                      color: '#E8EEF4',
                      boxShadow: 'none',
                      fontSize: 13,
                      padding: '8px 22px',
                    }}
                    onClick={() => start(false)}
                  >
                    NEW GAME
                  </button>
                  {saveSnapshot.hi > 0 && (
                    <div
                      style={{
                        fontSize: 10,
                        opacity: 0.5,
                        letterSpacing: '0.1em',
                      }}
                    >
                      BEST {saveSnapshot.hi.toLocaleString()}
                    </div>
                  )}
                </div>
              ) : (
                <button style={overlayBtn} onClick={() => start(false)}>
                  SET SAIL
                </button>
              )}
            </>,
          )}

        {/* PAUSED */}
        {screen === 'paused' &&
          overlay(
            <>
              <h2 style={{ margin: 0, fontSize: 26, color: '#F2D22E' }}>
                PAUSED
              </h2>
              <button style={overlayBtn} onClick={() => setPaused(false)}>
                RESUME
              </button>
              <button
                style={{
                  ...overlayBtn,
                  background: 'rgba(232,238,244,0.12)',
                  color: '#E8EEF4',
                  boxShadow: 'none',
                  fontSize: 13,
                  padding: '8px 22px',
                }}
                onClick={() => start(true)}
              >
                RESTART FROM CHECKPOINT
              </button>
              <button
                style={{
                  ...overlayBtn,
                  background: 'rgba(232,238,244,0.12)',
                  color: '#E8EEF4',
                  boxShadow: 'none',
                  fontSize: 13,
                  padding: '8px 22px',
                }}
                onClick={quitToTitle}
              >
                QUIT TO TITLE
              </button>
            </>,
          )}

        {/* GAME OVER */}
        {screen === 'over' &&
          overlay(
            <>
              <div
                style={{
                  fontSize: 12,
                  letterSpacing: '0.3em',
                  color: '#FF5454',
                }}
              >
                CAPSIZED — BUOY LOST AT SEA
              </div>
              <h2 style={{ margin: 0, fontSize: 30, color: '#F2D22E' }}>
                GAME OVER
              </h2>
              <div style={{ fontSize: 15, lineHeight: 1.8 }}>
                SCORE{' '}
                <span style={{ color: '#FFE066', fontWeight: 700 }}>
                  {gameOverSummary.score.toLocaleString()}
                </span>
                <br />
                <span style={{ fontSize: 12, opacity: 0.7 }}>
                  BEST {gameOverSummary.hi.toLocaleString()} · REACHED LEVEL{' '}
                  {gameOverSummary.level} (
                  {gameOverSummary.themeName}
                  )
                </span>
              </div>
              {gameOverSummary.checkpoint.level > 1 ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    alignItems: 'center',
                  }}
                >
                  <button style={overlayBtn} onClick={() => start(true)}>
                    CONTINUE · LEVEL {gameOverSummary.checkpoint.level} (
                    {THEMES[(gameOverSummary.checkpoint.level - 1) % THEMES.length].name})
                  </button>
                  <button
                    style={{
                      ...overlayBtn,
                      background: 'rgba(232,238,244,0.12)',
                      color: '#E8EEF4',
                      boxShadow: 'none',
                      fontSize: 13,
                      padding: '8px 22px',
                    }}
                    onClick={() => start(false)}
                  >
                    RESTART FROM LEVEL 1
                  </button>
                  <div
                    style={{
                      fontSize: 10,
                      opacity: 0.5,
                      letterSpacing: '0.1em',
                    }}
                  >
                    checkpoint saved · score banked at{' '}
                    {gameOverSummary.checkpoint.score.toLocaleString()}
                  </div>
                </div>
              ) : (
                <button style={overlayBtn} onClick={() => start(false)}>
                  SET SAIL AGAIN
                </button>
              )}
            </>,
          )}
      </div>
    </div>
  );
}

export default BuoyDefender;
