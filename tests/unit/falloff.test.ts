import { describe, expect, test } from "vitest";
import { MAX_ACTIVE_ENEMIES } from "../../src/contracts/constants.ts";
import {
  createFalloffScratch,
  falloffMultiplier,
  falloffOrder,
  resolveFalloff,
  targetingShape,
  type TargetingShape,
} from "../../src/rules/falloff.ts";

const EXPECTED_BY_RANK = [
  1,
  1,
  1,
  0.8,
  2 / 3,
  4 / 7,
  0.5,
  4 / 9,
  0.4,
  4 / 11,
  ...Array<number>(10).fill(0.35),
];

function resolve(
  shape: TargetingShape,
  ids: number[],
  distancesSq: number[],
) {
  const result = resolveFalloff(
    createFalloffScratch(),
    shape,
    ids,
    distancesSq,
    ids.length,
  );
  return {
    ids: Array.from(result.targetIds.subarray(0, result.count)),
    multipliers: Array.from(result.multipliers.subarray(0, result.count)),
  };
}

function totalReduction(targets: number): number {
  let total = 0;
  for (let rank = 1; rank <= targets; rank += 1) {
    total += falloffMultiplier(rank);
  }
  return 1 - total / targets;
}

describe("falloffMultiplier", () => {
  test.each(EXPECTED_BY_RANK.map((value, index) => [index + 1, value]))(
    "rank %i",
    (rank, expected) => {
      expect(falloffMultiplier(rank)).toBeCloseTo(expected, 10);
    },
  );

  test("reduces total damage by ~32.5% at 10 targets and ~48.8% at 20", () => {
    expect(totalReduction(10)).toBeCloseTo(0.325, 3);
    expect(totalReduction(20)).toBeCloseTo(0.488, 3);
  });
});

describe("targeting shape", () => {
  test.each<[number | null, TargetingShape]>([
    [null, "narrow"],
    [59.99, "narrow"],
    [60, "medium"],
    [90, "medium"],
    [90.01, "wide"],
  ])("radius %s is %s", (radius, shape) => {
    expect(targetingShape(radius, ["aoe"])).toBe(shape);
  });

  test("chain and pierce follow hit sequence regardless of radius", () => {
    expect(falloffOrder(["chain"])).toBe("hitSequence");
    expect(falloffOrder(["nova"])).toBe("distance");
    expect(targetingShape(null, ["chain"])).toBe("sequence");
    expect(targetingShape(120, ["projectile", "pierce"])).toBe("sequence");
  });
});

describe("resolveFalloff", () => {
  test("orders by distance then id, independent of input order", () => {
    const forward = resolve("medium", [9, 4, 7, 2, 5], [25, 100, 25, 100, 1]);
    const reversed = resolve("medium", [5, 2, 7, 4, 9], [1, 100, 25, 100, 25]);

    expect(forward.ids).toEqual([5, 7, 9, 2, 4]);
    expect(reversed).toEqual(forward);
    expect(forward.multipliers[3]).toBeCloseTo(0.8, 6);
    expect(forward.multipliers[4]).toBeCloseTo(2 / 3, 6);
  });

  test("keeps hit order for chain and pierce", () => {
    const result = resolve("sequence", [8, 3, 6, 1], [400, 9, 100, 1]);

    expect(result.ids).toEqual([8, 3, 6, 1]);
    expect(result.multipliers[3]).toBeCloseTo(0.8, 6);
  });

  test("applies no falloff to narrow hits", () => {
    const result = resolve("narrow", [1, 2, 3, 4, 5], [1, 2, 3, 4, 5]);

    expect(result.multipliers).toEqual([1, 1, 1, 1, 1]);
  });

  test("reuses the scratch buffers across casts", () => {
    const scratch = createFalloffScratch();
    const first = resolveFalloff(scratch, "wide", [3, 1], [2, 1], 2);
    const second = resolveFalloff(scratch, "wide", [7], [5], 1);

    expect(second).toBe(first);
    expect(second.count).toBe(1);
    expect(second.targetIds[0]).toBe(7);
  });

  test("rejects more targets than the scratch can hold", () => {
    const tooMany = MAX_ACTIVE_ENEMIES + 1;

    expect(() =>
      resolveFalloff(createFalloffScratch(), "medium", [], [], tooMany),
    ).toThrow(RangeError);
  });
});
