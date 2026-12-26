import {
  FIXED_DT_SECONDS,
  MAX_WAVE_SECONDS,
  SIM_TICK_HZ,
  type SimSetup,
} from "../../src/contracts/index.ts";
import { createSim, type SimContent } from "../../src/sim/index.ts";
import type { Autopilot } from "./autopilot.ts";
import type { WaveStatus } from "./types.ts";

const TIMEOUT_GRACE_SECONDS = 60;
const MAX_TICKS = (MAX_WAVE_SECONDS + TIMEOUT_GRACE_SECONDS) * SIM_TICK_HZ;

export interface WavePlay {
  readonly status: WaveStatus;
  readonly clearSeconds: number;
  readonly hp: number;
  readonly level: number;
  readonly xp: number;
  readonly goldDropped: number;
  readonly combatRng: SimSetup["combatRng"];
}

export function playWave(
  setup: SimSetup,
  content: SimContent,
  autopilot: Autopilot,
): WavePlay {
  const sim = createSim(setup, content);
  let ticks = 0;
  let goldDropped = 0;
  while (sim.status === "running" && ticks < MAX_TICKS) {
    sim.step(autopilot(sim.snapshot));
    sim.drainEvents((event) => {
      if (event.type === "pickupCollected" && event.kind === "gold") {
        goldDropped += event.amount;
      }
    });
    ticks += 1;
  }
  const { hp, level, xp } = sim.snapshot.hero;
  return {
    status: sim.status === "running" ? "timeout" : sim.status,
    clearSeconds: ticks * FIXED_DT_SECONDS,
    hp,
    level,
    xp,
    goldDropped,
    combatRng: sim.combatRng(),
  };
}
