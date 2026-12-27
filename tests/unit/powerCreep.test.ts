import { describe, expect, test } from "vitest";
import {
  emptyStore,
  fullyUnlockedStore,
  permanentStartDifferences,
  relicSidegrades,
} from "../balance/powerCreep.ts";

describe("zero power creep", () => {
  test("a fully unlocked codex starts exactly like an empty one", () => {
    const { store, codex } = fullyUnlockedStore();
    expect(store.load("codex").data).toEqual(codex);
    expect(permanentStartDifferences()).toEqual([]);
  });

  test("the codex save carries no stat or gold modifiers", () => {
    const codex = emptyStore().load("codex").data;
    expect(Object.keys(codex).sort()).toEqual([
      "events",
      "gear",
      "hostiles",
      "skills",
    ]);
  });

  test("every relic trades an upside for a downside", () => {
    expect(relicSidegrades()).toEqual({ total: 5, sidegrades: 5 });
  });
});
