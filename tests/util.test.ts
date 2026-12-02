import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clamp,
  formatTime,
  increase,
  mulberry32,
  overlap,
  wrapDelta,
} from '../src/game/util';

test('formatTime renders minutes, seconds, and centiseconds', () => {
  assert.equal(formatTime(0), '0:00.00');
  assert.equal(formatTime(61_234.9), '1:01.23');
  assert.equal(formatTime(10 * 60_000 + 9_999), '10:09.99');
  assert.equal(formatTime(null), '--:--.--');
  assert.equal(formatTime(Infinity), '--:--.--');
});

test('increase wraps positions in both directions', () => {
  assert.equal(increase(950, 100, 1000), 50);
  assert.equal(increase(50, -100, 1000), 950);
  assert.equal(increase(50, 0, 1000), 50);
  assert.equal(increase(50, 2500, 1000), 550);
});

test('wrapDelta chooses the shortest direction across the start line', () => {
  assert.equal(wrapDelta(50, 950, 1000), 100);
  assert.equal(wrapDelta(950, 50, 1000), -100);

  // This is the interpolation used by ghost playback at the lap boundary.
  const midpoint = increase(950, wrapDelta(50, 950, 1000) * 0.5, 1000);
  assert.equal(midpoint, 0);
});

test('clamp and overlap preserve their boundary behavior', () => {
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(11, 0, 10), 10);
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(overlap(0, 1, 1, 1), true);
  assert.equal(overlap(0, 1, 1.01, 1), false);
});

test('mulberry32 produces repeatable sequences', () => {
  const a = mulberry32(20771);
  const b = mulberry32(20771);
  const sequence = Array.from({ length: 20 }, () => a());
  assert.deepEqual(sequence, Array.from({ length: 20 }, () => b()));
  assert.ok(sequence.every((value) => value >= 0 && value < 1));
});
