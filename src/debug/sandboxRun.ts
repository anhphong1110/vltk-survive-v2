import type { HeroState } from "../contracts/hero.ts";
import type { SectId } from "../contracts/skills.ts";
import { P50_START_LEVELS_01_30 } from "../data/waves/w11_30.ts";
import type { SimContent } from "../sim/registries.ts";
import { Run } from "../sim/run.ts";
import { startingHero } from "../sim/run/heroStart.ts";
import { referenceBuild } from "../sim/run/referenceBuild.ts";
import {
  createSimulatedGear,
  type LoadoutProvider,
} from "../sim/run/simulatedGear.ts";

export class SandboxRunFactory {
  private readonly loadouts = new Map<SectId, LoadoutProvider>();

  constructor(
    private readonly content: SimContent,
    private readonly seed = 1,
  ) {}

  create(sectId: SectId, wave: number): Run {
    const { content, seed } = this;
    const start = startingHero(sectId);
    const level = P50_START_LEVELS_01_30[wave - 1] ?? start.level;
    const hero = referenceBuild(start, level, (id) => content.skills.has(id));
    const loadout = this.loadoutFor(sectId, start);
    return new Run({ seed, content, loadout, hero, firstWave: wave });
  }

  private loadoutFor(sectId: SectId, hero: HeroState): LoadoutProvider {
    let loadout = this.loadouts.get(sectId);
    if (loadout === undefined) {
      loadout = createSimulatedGear(this.content, { hero });
      this.loadouts.set(sectId, loadout);
    }
    return loadout;
  }
}
