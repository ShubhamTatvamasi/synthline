/** Defensive persistence for race records and player options. */

import type { BestRecord, GhostSample } from './types';

const BEST_KEY = 'synthline:best:v1';
const BEST_LAP_KEY = 'synthline:best-lap:v1';
const OPTS_KEY = 'synthline:opts:v1';

export interface GameOptions {
  music: boolean;
  sfx: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPositiveTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function parseGhost(value: unknown): GhostSample[] {
  if (!Array.isArray(value)) return [];

  const samples: GhostSample[] = [];
  let previousTime = -1;
  for (const sample of value) {
    if (!isObject(sample)) return [];
    const { t, lap, pos, x } = sample;
    if (
      typeof t !== 'number' ||
      !Number.isFinite(t) ||
      t < 0 ||
      t < previousTime ||
      typeof lap !== 'number' ||
      !Number.isInteger(lap) ||
      lap < 1 ||
      typeof pos !== 'number' ||
      !Number.isFinite(pos) ||
      pos < 0 ||
      typeof x !== 'number' ||
      !Number.isFinite(x)
    ) {
      return [];
    }
    samples.push({ t, lap, pos, x });
    previousTime = t;
  }
  return samples;
}

/** Parse a record without trusting the shape or numeric values from storage. */
export function parseBestRecord(raw: string | null): BestRecord | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed) || !isPositiveTime(parsed.totalMs)) return null;

    const lapMs = Array.isArray(parsed.lapMs)
      ? parsed.lapMs.filter(isPositiveTime)
      : [];
    const fastestStoredLap = lapMs.length > 0 ? Math.min(...lapMs) : null;
    const bestLapMs = isPositiveTime(parsed.bestLapMs)
      ? Math.min(parsed.bestLapMs, fastestStoredLap ?? Infinity)
      : fastestStoredLap;

    return {
      totalMs: parsed.totalMs,
      lapMs,
      bestLapMs,
      ghost: parseGhost(parsed.ghost),
    };
  } catch {
    return null;
  }
}

export function loadBest(storage: StorageLike | null = browserStorage()): BestRecord | null {
  try {
    return parseBestRecord(storage?.getItem(BEST_KEY) ?? null);
  } catch {
    return null;
  }
}

export function saveBest(
  best: BestRecord,
  storage: StorageLike | null = browserStorage(),
): void {
  try {
    storage?.setItem(BEST_KEY, JSON.stringify(best));
    if (best.bestLapMs !== null) storage?.setItem(BEST_LAP_KEY, String(best.bestLapMs));
  } catch {
    // Storage can be unavailable in private mode; the in-memory record still works.
  }
}

/** A lap record can exist before the player has completed their first race. */
export function loadBestLap(storage: StorageLike | null = browserStorage()): number | null {
  try {
    const raw = storage?.getItem(BEST_LAP_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return isPositiveTime(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveBestLap(
  bestLapMs: number,
  storage: StorageLike | null = browserStorage(),
): void {
  if (!isPositiveTime(bestLapMs)) return;
  try {
    storage?.setItem(BEST_LAP_KEY, String(bestLapMs));
  } catch {
    // The in-memory record remains available for this session.
  }
}

export function parseOptions(raw: string | null): GameOptions {
  const defaults: GameOptions = { music: true, sfx: true };
  if (!raw) return defaults;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed)) return defaults;
    return {
      music: typeof parsed.music === 'boolean' ? parsed.music : defaults.music,
      sfx: typeof parsed.sfx === 'boolean' ? parsed.sfx : defaults.sfx,
    };
  } catch {
    return defaults;
  }
}

export function loadOptions(storage: StorageLike | null = browserStorage()): GameOptions {
  try {
    return parseOptions(storage?.getItem(OPTS_KEY) ?? null);
  } catch {
    return { music: true, sfx: true };
  }
}

export function saveOptions(
  options: GameOptions,
  storage: StorageLike | null = browserStorage(),
): void {
  try {
    storage?.setItem(OPTS_KEY, JSON.stringify(options));
  } catch {
    // Options simply remain session-only when storage is unavailable.
  }
}
