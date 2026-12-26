import {
  FIXED_DT_SECONDS,
  MAX_WAVE_SECONDS,
  SIM_TICK_HZ,
} from "../../src/contracts/index.ts";
import type { Run } from "../../src/sim/index.ts";
import type { Autopilot } from "./autopilot.ts";
import type { WaveStatus } from "./types.ts";

const TIMEOUT_GRACE_SECONDS = 60;
const MAX_TICKS = (MAX_WAVE_SECONDS + TIMEOUT_GRACE_SECONDS) * SIM_TICK_HZ;

export interface WavePlay {
  readonly status: WaveStatus;
  readonly clearSeconds: number;
  readonly hpRatio: number;
  readonly goldDropped: number;
}

function statusOf(run: Run): WaveStatus {
  if (run.sim.status === "running") return "timeout";
  return run.sim.status;
}

export function playWave(run: Run, autopilot: Autopilot): WavePlay {
  let ticks = 0;
  for (;;) {
    run.autoResolveLevelUps();
    if (run.phase !== "combat" || ticks >= MAX_TICKS) break;
    run.step(autopilot(run.sim.snapshot));
    ticks += 1;
  }
  const status = statusOf(run);
  const { hp, maxHp } = run.sim.snapshot.hero;
  return {
    status,
    clearSeconds: ticks * FIXED_DT_SECONDS,
    hpRatio: hp / maxHp,
    goldDropped: status === "cleared" ? run.waveResults.at(-1)!.goldEarned : 0,
  };
}
