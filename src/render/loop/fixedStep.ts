import { FIXED_DT_SECONDS } from "../../contracts/constants.ts";

export const MAX_FRAME_SECONDS = 0.067;
export const MAX_STEPS_PER_FRAME = 4;

const STEP_EPSILON = 1e-9;

export class FixedStepClock {
  elapsedSeconds = 0;
  private accumulator = 0;
  private lastMs = Number.NaN;

  get alpha(): number {
    return this.accumulator / FIXED_DT_SECONDS;
  }

  advance(nowMs: number): number {
    const elapsed = (nowMs - this.lastMs) / 1000;
    this.lastMs = nowMs;
    this.elapsedSeconds = elapsed > 0 ? elapsed : 0;
    if (!(elapsed > 0)) return 0;
    this.accumulator += Math.min(elapsed, MAX_FRAME_SECONDS);
    let steps = 0;
    while (
      steps < MAX_STEPS_PER_FRAME &&
      this.accumulator + STEP_EPSILON >= FIXED_DT_SECONDS
    ) {
      this.accumulator = Math.max(0, this.accumulator - FIXED_DT_SECONDS);
      steps += 1;
    }
    this.accumulator = Math.min(this.accumulator, FIXED_DT_SECONDS);
    return steps;
  }

  hold(nowMs: number): void {
    this.lastMs = nowMs;
  }

  reset(): void {
    this.accumulator = 0;
    this.lastMs = Number.NaN;
  }
}
