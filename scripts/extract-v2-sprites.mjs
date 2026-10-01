// One-off: pulls the v2 base64 sprites out of BuoyDefender.tsx into PNG slot files.
// Safe to delete together with BuoyDefender.tsx in Phase 8.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SRC = 'src/components/BuoyDefender.tsx';
const OUT = 'src/assets/sprites';
// v2 constant prefix → v3 slot key. M3 (DREADNOUGHT) is retired and not extracted.
const MAP = { BUOY: 'buoy', VESSEL: 'patrol', TUG: 'tug', DRONE: 'drone', M1: 'squatter', M2: 'goliath' };

const text = readFileSync(SRC, 'utf8');
mkdirSync(OUT, { recursive: true });

let written = 0;
for (const [, name, b64] of text.matchAll(/const (\w+)_SRC =\s*'data:image\/png;base64,([^']+)'/g)) {
  const slot = MAP[name];
  if (!slot) continue;
  writeFileSync(`${OUT}/${slot}.png`, Buffer.from(b64, 'base64'));
  written += 1;
  console.log(`${name}_SRC -> ${OUT}/${slot}.png`);
}

const expected = Object.keys(MAP).length;
if (written !== expected) {
  console.error(`expected ${expected} sprites, wrote ${written}`);
  process.exit(1);
}
