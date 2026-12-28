import {
  BOT_PROFILE_SPECS,
  goldBudget,
  TOTAL_WAVES,
  type HeroState,
  type PowerProfile,
} from "../../src/contracts/index.ts";
import { Run, type SimContent } from "../../src/sim/index.ts";
import { createAutopilot } from "./autopilot.ts";
import { createGearTrack, type GearTrack } from "./gearTracks.ts";
import type { ShopperProfile } from "./shopperProfiles.ts";
import type {
  BalanceOptions,
  CampaignRun,
  RunEconomy,
  WaveOutcome,
} from "./types.ts";
import { spendSkillPoints } from "./spendPoints.ts";
import { playWave } from "./waveRun.ts";

export interface CampaignPlan {
  readonly options: BalanceOptions;
  readonly content: SimContent;
  readonly hero: HeroState;
  readonly seed: number;
  readonly profile: PowerProfile;
  readonly shopper?: ShopperProfile;
  readonly spend?: (run: Run) => void;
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

function playStages(
  plan: CampaignPlan,
  stages: readonly number[],
  track: GearTrack,
): { waves: WaveOutcome[]; economy: RunEconomy } {
  const { options, content, hero, seed, profile } = plan;
  const spend = plan.spend ?? spendSkillPoints;
  const { pickupRate } = BOT_PROFILE_SPECS[profile];
  const autopilot = createAutopilot(profile, seed);
  const run = new Run({
    seed,
    content,
    hero,
    waveTables: options.pack.waveTables,
    morphologyFor: (wave) => options.pack.morphologyFor(wave),
    loadout: track.provider,
  });
  const waves: WaveOutcome[] = [];
  const lastWave = Math.max(...stages);
  let wallet = 0;
  let spent = 0;
  let usable = 0;
  let bonusGold = 0;
  for (;;) {
    const { wave } = run;
    const play = playWave(run, autopilot);
    const beforeJourney = run.gold;
    run.autoResolveJourney();
    bonusGold += run.gold - beforeJourney;
    const collected = Math.round(play.goldDropped * pickupRate);
    if (wave < TOTAL_WAVES) {
      usable += Math.round(goldBudget(wave) * pickupRate);
      wallet += collected;
      const cost =
        play.status === "cleared" ? track.visit(run, wallet) : 0;
      wallet -= cost;
      spent += cost;
    }
    if (stages.includes(wave)) {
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
    spend(run);
    run.startNextWave();
  }
  const reached = new Set(waves.map((outcome) => outcome.wave));
  const missing = stages.filter((wave) => !reached.has(wave));
  const { goldEarned, goldSpent, goldSpentBySink } = run.state();
  return {
    waves: [...waves, ...missing.map(unreached)],
    economy: {
      goldEarned,
      goldSpent,
      bonusGold,
      sinks: goldSpentBySink!,
    },
  };
}

export function runCampaign(plan: CampaignPlan): CampaignRun {
  const { options, hero, seed, profile } = plan;
  const track = createGearTrack(plan);
  return {
    seed,
    sectId: hero.sectId,
    profile,
    ...playStages(plan, options.waves, track),
    loadouts: track.startedWith,
  };
}
