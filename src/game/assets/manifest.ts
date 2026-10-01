/* Sprite slots. Gameplay code refers to slot keys only. Preload loads
   src/assets/sprites/<key>.png when present, else draws the placeholder
   under the same key. Sizes are display sizes in logical px. */

export type SlotKey = 'buoy' | 'drone' | 'tug' | 'patrol' | 'squatter' | 'goliath';

export interface SpriteSlot {
  key: SlotKey;
  file: string;
  size: { w: number; h: number };
  /** origin; y is the waterline for floating things */
  anchor: { x: number; y: number };
  frames?: { w: number; h: number; count: number; fps: number };
  purpose: string;
}

export const SLOTS: Record<SlotKey, SpriteSlot> = {
  buoy: {
    key: 'buoy',
    file: 'buoy.png',
    size: { w: 86, h: 88 },
    anchor: { x: 0.5, y: 0.84 },
    purpose: 'Hero: the yellow LIDAR buoy',
  },
  drone: {
    key: 'drone',
    file: 'drone.png',
    size: { w: 64, h: 38 },
    anchor: { x: 0.5, y: 0.5 },
    purpose: 'Air enemies: scout, darter, gunner, bomber',
  },
  tug: {
    key: 'tug',
    file: 'tug.png',
    size: { w: 64, h: 65 },
    anchor: { x: 0.5, y: 0.72 },
    purpose: 'Surface enemy: rogue work tug',
  },
  patrol: {
    key: 'patrol',
    file: 'patrol.png',
    size: { w: 128, h: 52 },
    anchor: { x: 0.5, y: 0.69 },
    purpose: 'Surface enemy: patrol vessel',
  },
  squatter: {
    key: 'squatter',
    file: 'squatter.png',
    size: { w: 120, h: 212 },
    anchor: { x: 0.5, y: 0.92 },
    purpose: 'Boss L1: THE SQUATTER',
  },
  goliath: {
    key: 'goliath',
    file: 'goliath.png',
    size: { w: 96, h: 86 },
    anchor: { x: 0.5, y: 0.81 },
    purpose: 'Boss L2: GOLIATH-056',
  },
};

export const SLOT_KEYS = Object.keys(SLOTS) as SlotKey[];

/** Match `import.meta.glob` results (path → url) to slots by exact file name. */
export function resolveSlotUrls(found: Record<string, string>): {
  urls: Partial<Record<SlotKey, string>>;
  missing: SlotKey[];
  unknown: string[];
} {
  const byFile = new Map<string, string>();
  for (const [path, url] of Object.entries(found)) {
    byFile.set(path.slice(path.lastIndexOf('/') + 1), url);
  }
  const urls: Partial<Record<SlotKey, string>> = {};
  const missing: SlotKey[] = [];
  for (const key of SLOT_KEYS) {
    const url = byFile.get(SLOTS[key].file);
    if (url) urls[key] = url;
    else missing.push(key);
  }
  const known = new Set(SLOT_KEYS.map((k) => SLOTS[k].file));
  const unknown = [...byFile.keys()].filter((f) => !known.has(f));
  return { urls, missing, unknown };
}
