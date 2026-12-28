import process from "node:process";
import type { SectId } from "../../../src/contracts/index.ts";
import { formatGate } from "../auditGates.ts";
import { fullOptions } from "../options.ts";
import { runShards } from "../shardPool.ts";
import {
  describeUngatedRanges,
  evaluateArchetypeGates,
  wholeRunMedian,
  type ArchetypeRun,
} from "./gates.ts";
import { ARCHETYPE_IDS, type ArchetypeId } from "./policies.ts";

export interface ArchetypeShard {
  readonly sectId: SectId;
  readonly seed: number;
  readonly archetype: ArchetypeId;
}

const { seeds, sects, waves } = fullOptions();
const planned: ArchetypeShard[] = ARCHETYPE_IDS.flatMap((archetype) =>
  sects.flatMap((sectId) =>
    seeds.map((seed) => ({ sectId, seed, archetype })),
  ),
);
const shards = await runShards<ArchetypeShard, ArchetypeRun[]>(
  new URL("./shard.ts", import.meta.url),
  planned,
);
const runs = shards.flat();
const gates = evaluateArchetypeGates(runs, sects);
const failed = gates.filter((gate) => !gate.pass).length;
console.log(
  `Archetype audit | seeds 1-${seeds.length} | ${sects.join(", ")} | ` +
    `stages 1-${waves.length} | ${runs.length} campaigns`,
);
console.log(gates.map(formatGate).join("\n"));
for (const archetype of ARCHETYPE_IDS) {
  const totals = sects.map(
    (sect) =>
      `${sect} ${wholeRunMedian(runs, archetype, sect).toFixed(1)}s`,
  );
  console.log(`INFO  ${archetype} p50 whole-run median: ${totals.join(", ")}`);
  for (const sect of sects) {
    console.log(
      `INFO  ${archetype} ${sect} (not gated) ` +
        describeUngatedRanges(runs, archetype, sect),
    );
  }
}
console.log(
  failed === 0 ? "ARCHETYPE AUDIT PASS" : `ARCHETYPE AUDIT FAIL: ${failed}`,
);
process.exitCode = failed === 0 ? 0 : 1;
