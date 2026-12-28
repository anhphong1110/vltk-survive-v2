import { fork } from "node:child_process";
import { availableParallelism } from "node:os";

function runShardProcess<Shard extends object, Result>(
  module: URL,
  shard: Shard,
): Promise<Result> {
  return new Promise((resolve, reject) => {
    const child = fork(module);
    let result: Result | null = null;
    child.on("message", (message) => {
      result = message as Result;
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (result) resolve(result);
      else {
        const label = JSON.stringify(shard);
        reject(new Error(`audit shard ${label} exited ${code}`));
      }
    });
    child.send(shard);
  });
}

export async function runShards<Shard extends object, Result>(
  module: URL,
  shards: readonly Shard[],
): Promise<Result[]> {
  const results: Result[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < shards.length) {
      const index = next;
      next += 1;
      results[index] = await runShardProcess<Shard, Result>(
        module,
        shards[index]!,
      );
    }
  };
  const workers = Math.min(availableParallelism(), shards.length);
  await Promise.all(Array.from({ length: workers }, worker));
  return results;
}
