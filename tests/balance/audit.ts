import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import process from "node:process";
import type { SectId } from "../../src/contracts/index.ts";
import { evaluateGates, type Gate } from "./auditGates.ts";
import { fullOptions } from "./options.ts";
import type { BalanceResult } from "./types.ts";

export interface AuditShard {
  readonly sectId: SectId;
  readonly seed: number;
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

async function auditResult(): Promise<BalanceResult> {
  const { mode, pack, seeds, waves, sects } = fullOptions();
  const results = await simulateAll(
    sects.flatMap((sectId) => seeds.map((seed) => ({ sectId, seed }))),
  );
  return {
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
}

function formatGate({ name, measured, limit, pass }: Gate): string {
  return `${pass ? "PASS" : "FAIL"}  ${name}: ${measured}  [limit ${limit}]`;
}

const result = await auditResult();
const gates = evaluateGates(result);
const failed = gates.filter((gate) => !gate.pass).length;
console.log(
  `MUST-gate audit | seeds 1-${result.seeds.length} | ` +
    `${result.sects.join(", ")} | stages 1-${result.waves.length}`,
);
console.log(gates.map(formatGate).join("\n"));
console.log(failed === 0 ? "AUDIT PASS" : `AUDIT FAIL: ${failed} gate(s)`);
process.exitCode = failed === 0 ? 0 : 1;
