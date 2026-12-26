import { expect, test } from "vitest";

test("the perf suite has a monotonic clock", () => {
  const start = performance.now();
  expect(performance.now()).toBeGreaterThanOrEqual(start);
});
