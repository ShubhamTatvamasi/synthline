import assert from 'node:assert/strict';
import test from 'node:test';

import {
  loadBest,
  loadBestLap,
  loadOptions,
  parseBestRecord,
  parseOptions,
  saveBest,
  saveBestLap,
  saveOptions,
  type StorageLike,
} from '../src/game/storage';
import type { BestRecord, GhostSample } from '../src/game/types';

class MemoryStorage implements StorageLike {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

const ghost: GhostSample[] = [
  { t: 0, lap: 1, pos: 800, x: 0 },
  { t: 100, lap: 1, pos: 900, x: 0.1 },
];

test('legacy records migrate their fastest lap from the best race', () => {
  const record = parseBestRecord(JSON.stringify({
    totalMs: 65_000,
    lapMs: [22_000, 21_000, 22_000],
    ghost,
  }));

  assert.ok(record);
  assert.equal(record.bestLapMs, 21_000);
  assert.deepEqual(record.ghost, ghost);
});

test('an explicit all-time fastest lap survives a slower race record', () => {
  const record = parseBestRecord(JSON.stringify({
    totalMs: 65_000,
    lapMs: [22_000, 21_000, 22_000],
    bestLapMs: 19_500,
    ghost,
  }));

  assert.ok(record);
  assert.equal(record.bestLapMs, 19_500);
});

test('invalid records and malformed ghost samples fail safely', () => {
  assert.equal(parseBestRecord(null), null);
  assert.equal(parseBestRecord('{broken'), null);
  assert.equal(parseBestRecord('null'), null);
  assert.equal(parseBestRecord(JSON.stringify({ totalMs: -1, ghost })), null);
  assert.equal(parseBestRecord(JSON.stringify({ totalMs: 'fast', ghost })), null);

  const badGhost = parseBestRecord(JSON.stringify({
    totalMs: 65_000,
    lapMs: [21_000, 'unknown', -5],
    ghost: [{ t: 0, lap: 1, pos: 'unknown', x: 0 }],
  }));
  assert.ok(badGhost);
  assert.deepEqual(badGhost.lapMs, [21_000]);
  assert.deepEqual(badGhost.ghost, []);

  const unsortedGhost = parseBestRecord(JSON.stringify({
    totalMs: 65_000,
    lapMs: [],
    ghost: [ghost[1], ghost[0]],
  }));
  assert.ok(unsortedGhost);
  assert.deepEqual(unsortedGhost.ghost, []);
});

test('a standalone lap record persists before any race record exists', () => {
  const storage = new MemoryStorage();
  assert.equal(loadBest(storage), null);
  assert.equal(loadBestLap(storage), null);

  saveBestLap(9_000, storage);
  assert.equal(loadBestLap(storage), 9_000);
  assert.equal(loadBest(storage), null);
  saveBestLap(-1, storage);
  assert.equal(loadBestLap(storage), 9_000);
});

test('records and options round-trip through storage', () => {
  const storage = new MemoryStorage();
  const best: BestRecord = {
    totalMs: 65_000,
    lapMs: [22_000, 21_000, 22_000],
    bestLapMs: 19_500,
    ghost,
  };

  saveBest(best, storage);
  saveOptions({ music: false, sfx: true }, storage);
  assert.deepEqual(loadBest(storage), best);
  assert.equal(loadBestLap(storage), 19_500);
  assert.deepEqual(loadOptions(storage), { music: false, sfx: true });
  assert.deepEqual(parseOptions('{broken'), { music: true, sfx: true });
  assert.deepEqual(parseOptions(JSON.stringify({ music: false })), { music: false, sfx: true });
});

test('storage security errors do not break the game', () => {
  const unavailable: StorageLike = {
    getItem() {
      throw new Error('storage denied');
    },
    setItem() {
      throw new Error('storage denied');
    },
  };

  assert.equal(loadBest(unavailable), null);
  assert.deepEqual(loadOptions(unavailable), { music: true, sfx: true });
  assert.equal(loadBestLap(unavailable), null);
  assert.doesNotThrow(() => saveBestLap(9_000, unavailable));
  assert.doesNotThrow(() => saveOptions({ music: true, sfx: false }, unavailable));
});
