import assert from 'node:assert/strict';
import test from 'node:test';

import { CFG } from '../src/game/config';
import { buildTrack, clearTraffic, findSegment, resetTraffic } from '../src/game/track';

test('track geometry is deterministic, finite, and closed', () => {
  const first = buildTrack();
  const geometry = first.segments.map((segment) => ({
    curve: segment.curve,
    color: segment.color,
    p1y: segment.p1.world.y,
    p2y: segment.p2.world.y,
    sprites: segment.sprites,
  }));

  assert.ok(first.segments.length > 1000);
  assert.equal(first.length, first.segments.length * CFG.segLen);
  assert.equal(first.segments[0].p1.world.y, 0);
  assert.ok(Math.abs(first.segments.at(-1)!.p2.world.y) < 0.0001);

  for (const [index, segment] of first.segments.entries()) {
    assert.equal(segment.index, index);
    for (const point of [segment.p1.world, segment.p2.world]) {
      assert.ok(Number.isFinite(point.x));
      assert.ok(Number.isFinite(point.y));
      assert.ok(Number.isFinite(point.z));
    }
  }

  const second = buildTrack();
  assert.deepEqual(
    second.segments.map((segment) => ({
      curve: segment.curve,
      color: segment.color,
      p1y: segment.p1.world.y,
      p2y: segment.p2.world.y,
      sprites: segment.sprites,
    })),
    geometry,
  );
  assert.equal(findSegment(second, second.length), second.segments[0]);
});

test('traffic is registered with exactly one segment and can be reset', () => {
  const track = buildTrack();
  resetTraffic(track);

  assert.equal(track.cars.length, CFG.trafficCount);
  assert.equal(
    track.segments.reduce((count, segment) => count + segment.cars.length, 0),
    CFG.trafficCount,
  );

  const startSafe = 40 * CFG.segLen;
  for (const car of track.cars) {
    assert.ok(car.z >= startSafe && car.z < track.length);
    assert.ok(car.offset >= -0.76 && car.offset <= 0.76);
    assert.ok(car.speed >= CFG.maxSpeed * CFG.trafficMinSpeed);
    assert.ok(car.speed <= CFG.maxSpeed * CFG.trafficMaxSpeed);
    assert.equal(car.percent, (car.z % CFG.segLen) / CFG.segLen);
    assert.ok(findSegment(track, car.z).cars.includes(car));
  }

  clearTraffic(track);
  assert.equal(track.cars.length, 0);
  assert.ok(track.segments.every((segment) => segment.cars.length === 0));
});
