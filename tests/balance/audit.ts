import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import process from "node:process";
import type { SectId } from "../../src/contracts/index.ts";
import { describeSinkShares, evaluateGates, type Gate } from "./auditGates.ts";
import { fullOptions } from "./options.ts";
import type { BalanceResult, CampaignRun } from "./types.ts";

export interface AuditShard {
  readonly sectId: SectId;
  readonly seed: number;
  readonly unconstrained?: boolean;
}

type ShardResult = Pick<BalanceResult, "runs" | "dps">;

function simulate(shard: AuditShard): Promise<ShardResult> {
  return new Promise((resolve, reject) => {
    const child = fork(new URL("./auditShard.ts", import.meta.url));
    let result: ShardResult | null = null;
    child.on("message", (message) => {
      result = message as ShardResult;
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (result) resolve(result);
      else reject(new Error(`audit shard ${shard.sectId} exited ${code}`));
    });
    child.send(shard);
  });
}

async function simulateAll(
  shards: readonly AuditShard[],
): Promise<ShardResult[]> {
  const results: ShardResult[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < shards.length) {
      const index = next;
      next += 1;
      results[index] = await simulate(shards[index]!);
    }
  };
  const workers = Math.min(availableParallelism(), shards.length);
  await Promise.all(Array.from({ length: workers }, worker));
  return results;
}

interface Audit {
  readonly result: BalanceResult;
  readonly unconstrained: readonly CampaignRun[];
}

async function runAudit(): Promise<Audit> {
  const { mode, pack, seeds, waves, sects } = fullOptions();
  const planned: AuditShard[] = sects.flatMap((sectId) =>
    seeds.map((seed) => ({ sectId, seed })),
  );
  const diagnostics: AuditShard[] = sects.map((sectId) => ({
    sectId,
    seed: seeds[0]!,
    unconstrained: true,
  }));
  const shards = await simulateAll([...planned, ...diagnostics]);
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

function formatGate({ name, measured, limit, pass, advisory }: Gate): string {
  const status = pass ? "PASS" : advisory ? "OVER" : "FAIL";
  const note = advisory ? ", non-blocking" : "";
  return `${status}  ${name}: ${measured}  [limit ${limit}${note}]`;
}

const { result, unconstrained } = await runAudit();
const gates = evaluateGates(result);
const failed = gates.filter((gate) => !gate.pass && !gate.advisory).length;
console.log(
  `MUST-gate audit | seeds 1-${result.seeds.length} | ` +
    `${result.sects.join(", ")} | stages 1-${result.waves.length}`,
);
console.log(gates.map(formatGate).join("\n"));
console.log(
  `INFO  Unconstrained p50 sink shares (seed ${result.seeds[0]}, ` +
    `no plan): ${describeSinkShares(unconstrained)}`,
);
console.log(failed === 0 ? "AUDIT PASS" : `AUDIT FAIL: ${failed} gate(s)`);
process.exitCode = failed === 0 ? 0 : 1;
