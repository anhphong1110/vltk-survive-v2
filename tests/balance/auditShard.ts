import process from "node:process";
import { fullOptions } from "./options.ts";
import { runShard } from "./runner.ts";
import type { AuditShard } from "./audit.ts";

process.on("message", ({ sectId, seed }: AuditShard) => {
  const { runs, dps } = runShard(fullOptions(), sectId, [seed]);
  process.send!(
    { runs: runs.map((run) => ({ ...run, loadouts: [] })), dps },
    () => process.disconnect(),
  );
});
