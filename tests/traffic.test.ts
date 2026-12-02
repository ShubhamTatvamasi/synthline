import assert from 'node:assert/strict';
import test from 'node:test';

import { CFG } from '../src/game/config';
import { playerAvoidanceSteer } from '../src/game/traffic';

test('traffic ahead moves aside when the player closes in', () => {
  const steer = playerAvoidanceSteer(0, 0, 1000, CFG.maxSpeed, CFG.maxSpeed * 0.4);
  assert.ok(steer < 0);
});

test('faster traffic behind moves aside when approaching the player', () => {
  const steer = playerAvoidanceSteer(0, 0, -1000, CFG.maxSpeed * 0.4, CFG.maxSpeed);
  assert.ok(steer < 0);
});

test('traffic does not steer when the gap is growing or out of range', () => {
  assert.equal(playerAvoidanceSteer(0, 0, 1000, 3000, 6000), 0);
  assert.equal(playerAvoidanceSteer(0, 0, -1000, 6000, 3000), 0);
  assert.equal(playerAvoidanceSteer(0, 0, 10_000, 12_000, 3000), 0);
  assert.equal(playerAvoidanceSteer(0, 0, 0, 12_000, 3000), 0);
});

test('traffic only avoids lateral overlap and steers toward free space', () => {
  assert.equal(playerAvoidanceSteer(0, 1, 1000, 12_000, 3000), 0);
  assert.ok(playerAvoidanceSteer(0.8, 0.7, 1000, 12_000, 3000) < 0);
  assert.ok(playerAvoidanceSteer(-0.8, -0.7, 1000, 12_000, 3000) > 0);
});
