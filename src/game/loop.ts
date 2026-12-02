/** Fixed-step simulation with bounded catch-up for variable refresh rates. */

export const FIXED_STEP_SECONDS = 1 / 60;
const MAX_FRAME_SECONDS = 0.25;
const MAX_STEPS_PER_FRAME = Math.ceil(MAX_FRAME_SECONDS / FIXED_STEP_SECONDS);

export class FixedStepper {
  private accumulator = 0;

  reset(): void {
    this.accumulator = 0;
  }

  /** Advance by whole 60 Hz steps and carry the remainder to the next frame. */
  advance(frameSeconds: number, update: (dt: number) => void): number {
    if (!Number.isFinite(frameSeconds) || frameSeconds <= 0) return 0;
    this.accumulator += Math.min(frameSeconds, MAX_FRAME_SECONDS);

    let steps = 0;
    // The epsilon prevents a mathematically exact step from being lost to
    // floating-point rounding (for example 0.1 / (1 / 60)).
    while (
      this.accumulator + Number.EPSILON * 16 >= FIXED_STEP_SECONDS &&
      steps < MAX_STEPS_PER_FRAME
    ) {
      update(FIXED_STEP_SECONDS);
      this.accumulator -= FIXED_STEP_SECONDS;
      steps++;
    }
    return steps;
  }
}
