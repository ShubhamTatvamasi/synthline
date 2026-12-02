import assert from 'node:assert/strict';
import test from 'node:test';

import { FIXED_STEP_SECONDS, FixedStepper } from '../src/game/loop';

test('10 FPS frames catch up to real simulation time', () => {
  const stepper = new FixedStepper();
  let elapsed = 0;
  let steps = 0;

  for (let frame = 0; frame < 10; frame++) {
    steps += stepper.advance(0.1, (dt) => {
      elapsed += dt;
    });
  }

  assert.equal(steps, 60);
  assert.ok(Math.abs(elapsed - 1) < 1e-10);
  assert.equal(FIXED_STEP_SECONDS, 1 / 60);
});

test('high-refresh frames carry fractional steps without speeding up', () => {
  const stepper = new FixedStepper();
  let steps = 0;
  for (let frame = 0; frame < 120; frame++) {
    steps += stepper.advance(1 / 120, () => undefined);
  }
  assert.equal(steps, 60);
});

test('long stalls are bounded and reset discards partial steps', () => {
  const stepper = new FixedStepper();
  let elapsed = 0;
  const steps = stepper.advance(5, (dt) => {
    elapsed += dt;
  });
  assert.equal(steps, 15);
  assert.ok(Math.abs(elapsed - 0.25) < 1e-10);

  assert.equal(stepper.advance(0.01, () => undefined), 0);
  stepper.reset();
  assert.equal(stepper.advance(0.01, () => undefined), 0);
  assert.equal(stepper.advance(NaN, () => undefined), 0);
  assert.equal(stepper.advance(-1, () => undefined), 0);
});
