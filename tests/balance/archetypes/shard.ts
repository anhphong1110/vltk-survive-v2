import process from "node:process";
import { POWER_PROFILES } from "../../../src/contracts/index.ts";
import { runCampaign } from "../campaign.ts";
import { fullOptions } from "../options.ts";
import type { ArchetypeShard } from "./audit.ts";
import type { ArchetypeRun } from "./gates.ts";
import { archetypeSpender } from "./spendArchetype.ts";

function simulate({
  sectId,
  seed,
  archetype,
}: ArchetypeShard): ArchetypeRun[] {
  const options = fullOptions();
  const content = options.pack.createContent();
  const hero = options.pack.heroes[sectId]!;
  const spend = archetypeSpender(archetype);
  return POWER_PROFILES.map((profile) => ({
    ...runCampaign({ options, content, hero, seed, profile, spend }),
    loadouts: [],
    archetype,
  }));
}

process.on("message", (shard: ArchetypeShard) => {
  process.send!(simulate(shard), () => process.disconnect());
});
