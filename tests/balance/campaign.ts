import {
  BOT_PROFILE_SPECS,
  goldBudget,
  HEAL_AFTER_BOSS,
  HEAL_AFTER_WAVE,
  isBossWave,
  seedRngState,
  TOTAL_WAVES,
  type HeroState,
  type PowerProfile,
} from "../../src/contracts/index.ts";
import { waveBudget } from "../../src/rules/waveBudget.ts";
import type { SimContent } from "../../src/sim/index.ts";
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
  loadoutFor(wave: number): Loadout;
}

export function runCampaign(plan: CampaignPlan): CampaignRun {
  const { options, content, seed, profile } = plan;
  const { pickupRate } = BOT_PROFILE_SPECS[profile];
  const autopilot = createAutopilot(profile, seed);
  const shopper = createShopper(profile);
  const waves: WaveOutcome[] = [];
  let hero = plan.hero;
  let combatRng = seedRngState(seed, "combat");
  let hpRatio = 1;
  let wallet = 0;
  let spent = 0;
  let usable = 0;
  for (const wave of options.waves) {
    const { stats, modifiers } = plan.loadoutFor(wave);
    const play = playWave(
      {
        wave: waveBudget(wave, options.pack.morphologyFor(wave)),
        hero: { ...hero, hp: stats.maxHp * hpRatio },
        stats,
        ...modifiers,
        legendaryEffectIds: [],
        setBonusIds: [],
        manualIds: [],
        relicId: null,
        combatRng,
      },
      content,
      autopilot,
    );
    const collected = Math.round(play.goldDropped * pickupRate);
    if (wave < TOTAL_WAVES) {
      usable += Math.round(goldBudget(wave) * pickupRate);
      wallet += collected;
      const cost = shopper.visit(wave, wallet);
      wallet -= cost;
      spent += cost;
    }
    waves.push({
      wave,
      status: play.status,
      clearSeconds: play.clearSeconds,
      hpRatio: play.hp / stats.maxHp,
      goldCollected: collected,
      goldSpent: spent,
      goldUsable: usable,
    });
    const heal = isBossWave(wave) ? HEAL_AFTER_BOSS : HEAL_AFTER_WAVE;
    hpRatio =
      play.status === "cleared"
        ? Math.min(1, play.hp / stats.maxHp + heal)
        : 1;
    combatRng = play.combatRng;
    hero = { ...hero, level: play.level, xp: play.xp };
  }
  return { seed, sectId: hero.sectId, profile, waves };
}
