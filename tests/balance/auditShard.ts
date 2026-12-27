import process from "node:process";
import { fullOptions } from "./options.ts";
import { runShard, runUnconstrainedP50 } from "./runner.ts";
import type { AuditShard } from "./audit.ts";

function simulate({ sectId, seed, unconstrained }: AuditShard) {
  return unconstrained
    ? { runs: [runUnconstrainedP50(fullOptions(), sectId, seed)], dps: [] }
    : runShard(fullOptions(), sectId, [seed]);
}

process.on("message", (shard: AuditShard) => {
  const { runs, dps } = simulate(shard);
  process.send!(
    { runs: runs.map((run) => ({ ...run, loadouts: [] })), dps },
    () => process.disconnect(),
  );
});
