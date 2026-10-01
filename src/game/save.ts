/* Versioned localStorage save. Unreadable data falls back to defaults,
   field by field. Never throws. */

export interface Settings {
  muted: boolean;
  reduceMotion: boolean;
}

export interface SaveData {
  hi: number;
  /** level to resume from */
  checkpoint: number;
  checkpointScore: number;
  /** best survey result (0..3 objectives) per level */
  bestSurvey: Record<number, number>;
  settings: Settings;
}

export const SAVE_KEY = 'buoy-defender:v3';

type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'setItem'>;

export function defaultSave(): SaveData {
  return {
    hi: 0,
    checkpoint: 1,
    checkpointScore: 0,
    bestSurvey: {},
    settings: { muted: false, reduceMotion: false },
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const wholeAtLeast = (v: unknown, min: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : fallback;

const bool = (v: unknown, fallback: boolean): boolean =>
  typeof v === 'boolean' ? v : fallback;

export function parseSave(raw: string | null): SaveData {
  const d = defaultSave();
  if (raw === null) return d;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return d;
  }
  if (!isRecord(v)) return d;

  const bestSurvey: Record<number, number> = {};
  if (isRecord(v.bestSurvey)) {
    for (const [k, n] of Object.entries(v.bestSurvey)) {
      const level = Number(k);
      if (
        Number.isInteger(level) && level >= 1 &&
        typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 3
      ) {
        bestSurvey[level] = n;
      }
    }
  }
  const s: Record<string, unknown> = isRecord(v.settings) ? v.settings : {};

  return {
    hi: wholeAtLeast(v.hi, 0, d.hi),
    checkpoint: wholeAtLeast(v.checkpoint, 1, d.checkpoint),
    checkpointScore: wholeAtLeast(v.checkpointScore, 0, d.checkpointScore),
    bestSurvey,
    settings: {
      muted: bool(s.muted, d.settings.muted),
      reduceMotion: bool(s.reduceMotion, d.settings.reduceMotion),
    },
  };
}

function browserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadSave(storage: Reader | null = browserStorage()): SaveData {
  if (!storage) return defaultSave();
  try {
    return parseSave(storage.getItem(SAVE_KEY));
  } catch {
    return defaultSave();
  }
}

/** @returns whether the save was persisted */
export function writeSave(data: SaveData, storage: Writer | null = browserStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
