import {
  BOT_PROFILE_SPECS,
  goldBudget,
  TOTAL_WAVES,
  type HeroState,
  type PowerProfile,
} from "../../src/contracts/index.ts";
import { Run, type SimContent } from "../../src/sim/index.ts";
import { createAutopilot } from "./autopilot.ts";
import { createShopper } from "./shopper.ts";
import type {
  BalanceOptions,
  CampaignRun,
  Loadout,
  WaveOutcome,
} from "./types.ts";
import { playWave } from "./waveRun.ts";

export interface CampaignPlan {
  readonly options: BalanceOptions;
  readonly content: SimContent;
  readonly hero: HeroState;
  readonly seed: number;
  readonly profile: PowerProfile;
  loadoutFor(wave: number, hero: HeroState): Loadout;
}

function unreached(wave: number): WaveOutcome {
  return {
    wave,
    status: "unreached",
    clearSeconds: 0,
    hpRatio: 0,
    goldCollected: 0,
    goldSpent: 0,
    goldUsable: 0,
  };
}

export function runCampaign(plan: CampaignPlan): CampaignRun {
  const { options, content, hero, seed, profile } = plan;
  const { pickupRate } = BOT_PROFILE_SPECS[profile];
  const autopilot = createAutopilot(profile, seed);
  const shopper = createShopper(profile);
  const run = new Run({
    seed,
    content,
    hero,
    waveTables: options.pack.waveTables,
    morphologyFor: (wave) => options.pack.morphologyFor(wave),
    loadout: (wave, current) => plan.loadoutFor(wave, current),
  });
  const waves: WaveOutcome[] = [];
  const lastWave = Math.max(...options.waves);
  let wallet = 0;
  let spent = 0;
  let usable = 0;
  for (;;) {
    const { wave } = run;
    const play = playWave(run, autopilot);
    const collected = Math.round(play.goldDropped * pickupRate);
    if (wave < TOTAL_WAVES) {
      usable += Math.round(goldBudget(wave) * pickupRate);
      wallet += collected;
      const cost = shopper.visit(wave, wallet);
      wallet -= cost;
      spent += cost;
    }
    if (options.waves.includes(wave)) {
      waves.push({
        wave,
        status: play.status,
        clearSeconds: play.clearSeconds,
        hpRatio: play.hpRatio,
        goldCollected: collected,
        goldSpent: spent,
        goldUsable: usable,
      });
    }
    if (play.status !== "cleared" || wave >= lastWave) break;
    run.startNextWave();
  }
  const reached = new Set(waves.map((outcome) => outcome.wave));
  const missing = options.waves.filter((wave) => !reached.has(wave));
  return {
    seed,
    sectId: hero.sectId,
    profile,
    waves: [...waves, ...missing.map(unreached)],
  };
}
