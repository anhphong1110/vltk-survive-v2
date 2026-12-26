import type { Loadout } from "../../src/rules/simulatedGear.ts";
import {
  createRealGear,
  type LoadoutProvider,
  type Run,
} from "../../src/sim/index.ts";
import type { CampaignPlan } from "./campaign.ts";
import { createRealShopper } from "./realShopper.ts";
import { createShopper } from "./shopper.ts";

export interface GearTrack {
  readonly provider: LoadoutProvider;
  readonly startedWith: Loadout[];
  visit(run: Run, gold: number): number;
}

export function createRealGearTrack({
  content,
  profile,
}: CampaignPlan): GearTrack {
  const shopper = createRealShopper(content, profile);
  const realGear = createRealGear(content);
  const startedWith: Loadout[] = [];
  return {
    provider(wave, context) {
      const loadout = realGear(wave, context);
      startedWith[wave - 1] ??= loadout;
      return loadout;
    },
    startedWith,
    visit: (run, gold) => shopper.visit(run, gold),
  };
}

export function createSimulatedGearTrack({
  loadout,
  profile,
}: CampaignPlan): GearTrack {
  const shopper = createShopper(profile);
  return {
    provider: loadout,
    startedWith: [],
    visit: (run, gold) => shopper.visit(run.wave, gold),
  };
}
