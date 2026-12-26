import type { HeroState } from "../contracts/hero.ts";
import {
  SECT_SPECS,
  type ActiveSkillId,
  type SectId,
} from "../contracts/skills.ts";
import { P50_START_LEVELS_01_10 } from "../data/waves/w01_10.ts";
import type { SimContent } from "../sim/registries.ts";
import { Run } from "../sim/run.ts";
import { startingHero } from "../sim/run/heroStart.ts";
import { referenceBuild } from "../sim/run/referenceBuild.ts";
import {
  createSimulatedGear,
  type LoadoutProvider,
} from "../sim/run/simulatedGear.ts";

const FALLBACK_SECT: SectId = "huyenLoi";

export function hasSectSkills(content: SimContent, sectId: SectId): boolean {
  return SECT_SPECS[sectId].activeSkills.some((id) => content.skills.has(id));
}

function openingSkill(content: SimContent, sectId: SectId): ActiveSkillId {
  const source = hasSectSkills(content, sectId) ? sectId : FALLBACK_SECT;
  return SECT_SPECS[source].activeSkills.find((id) => content.skills.has(id))!;
}

export function sandboxHero(content: SimContent, sectId: SectId): HeroState {
  const skillId = openingSkill(content, sectId);
  return {
    ...startingHero(sectId),
    activeSkills: [{ skillId, level: 1, variantId: null }],
  };
}

export class SandboxRunFactory {
  private readonly loadouts = new Map<SectId, LoadoutProvider>();

  constructor(
    private readonly content: SimContent,
    private readonly seed = 1,
  ) {}

  create(sectId: SectId, wave: number): Run {
    const { content, seed } = this;
    const start = sandboxHero(content, sectId);
    const level = P50_START_LEVELS_01_10[wave - 1] ?? start.level;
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
