import process from "node:process";
import type { SectId } from "../../src/contracts/index.ts";
import {
  describeSinkShares,
  evaluateGates,
  formatGate,
} from "./auditGates.ts";
import { fullOptions } from "./options.ts";
import { runShards } from "./shardPool.ts";
import type { BalanceResult, CampaignRun } from "./types.ts";

export interface AuditShard {
  readonly sectId: SectId;
  readonly seed: number;
  readonly unconstrained?: boolean;
}

type ShardResult = Pick<BalanceResult, "runs" | "dps">;

interface Audit {
  readonly result: BalanceResult;
  readonly unconstrained: readonly CampaignRun[];
}

async function runAudit(): Promise<Audit> {
  const { mode, pack, seeds, waves, sects } = fullOptions();
  const planned: AuditShard[] = sects.flatMap((sectId) =>
    seeds.map((seed) => ({ sectId, seed })),
  );
  const diagnostics: AuditShard[] = planned.map((shard) => ({
    ...shard,
    unconstrained: true,
  }));
  const shards = await runShards<AuditShard, ShardResult>(
    new URL("./auditShard.ts", import.meta.url),
    [...planned, ...diagnostics],
  );
  const results = shards.slice(0, planned.length);
  const result: BalanceResult = {
    mode,
    packId: pack.id,
    realGearLastWave: pack.realGearLastWave,
    seeds,
    waves,
    sects,
    skippedWaves: [],
    skippedSects: [],
    runs: results.flatMap((shard) => shard.runs),
    dps: results.flatMap((shard) => shard.dps),
    rawDps: [],
  };
  const unconstrained = shards
    .slice(planned.length)
    .flatMap((shard) => shard.runs);
  return { result, unconstrained };
}

const { result, unconstrained } = await runAudit();
const gates = evaluateGates(result, unconstrained);
const failed = gates.filter((gate) => !gate.pass).length;
console.log(
  `MUST-gate audit | seeds 1-${result.seeds.length} | ` +
    `${result.sects.join(", ")} | stages 1-${result.waves.length}`,
);
console.log(gates.map(formatGate).join("\n"));
console.log(
  `INFO  Unconstrained p50 sink shares (seeds 1-${result.seeds.length}, ` +
    `no plan): ${describeSinkShares(unconstrained)}`,
);
console.log(failed === 0 ? "AUDIT PASS" : `AUDIT FAIL: ${failed} gate(s)`);
process.exitCode = failed === 0 ? 0 : 1;
