import type { Loadout } from "../../src/rules/simulatedGear.ts";
import {
  createRealGear,
  type LoadoutProvider,
  type Run,
} from "../../src/sim/index.ts";
import type { CampaignPlan } from "./campaign.ts";
import { createRealShopper } from "./realShopper.ts";
import type { WaveLoadout } from "./types.ts";

export interface GearTrack {
  readonly provider: LoadoutProvider;
  readonly startedWith: Loadout[];
  visit(run: Run, gold: number): number;
}

function recordingTrack(
  source: LoadoutProvider,
  visit: GearTrack["visit"],
): GearTrack {
  const startedWith: Loadout[] = [];
  return {
    provider(wave, context) {
      const loadout = source(wave, context);
      startedWith[wave - 1] ??= loadout;
      return loadout;
    },
    startedWith,
    visit,
  };
}

function createShopGearTrack({
  content,
  profile,
  seed,
  shopper: override,
}: CampaignPlan): GearTrack {
  const shopper = createRealShopper(content, profile, seed, override);
  return recordingTrack(createRealGear(content), (run, gold) =>
    shopper.visit(run, gold),
  );
}

function createInjectedGearTrack(loadout: WaveLoadout): GearTrack {
  return recordingTrack(loadout, () => 0);
}

export function createGearTrack(plan: CampaignPlan): GearTrack {
  const { options, content, hero, profile } = plan;
  const { createGear, baseStats } = options.pack;
  return createGear
    ? createInjectedGearTrack(
        createGear({ content, profile, baseStats, hero }),
      )
    : createShopGearTrack(plan);
}
