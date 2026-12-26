import { describe, expect, test } from "vitest";
import {
  RUN_PHASES,
  type RunPhase,
  type RunState,
} from "../../src/contracts/index.ts";
import {
  canBuyPotion,
  canBuyShopOffer,
  canChangeElement,
  canEnhanceSlot,
  canReforgeGear,
  canRemoveGem,
  canRerollShop,
  canResolveReforge,
  canSellGear,
  canSocketGem,
  rerollShop,
} from "../../src/rules/index.ts";
import { deepFreeze, gearItem, runState } from "./runState.fixtures.ts";

function ready(phase: RunPhase): RunState {
  return runState({
    phase,
    gear: [gearItem(0, { sockets: ["kim-1", null] }), gearItem(1)],
    gems: ["moc-1"],
    shop: {
      rerollCount: 0,
      offers: [{ kind: "gem", gemId: "kim-1", price: 150, sold: false }],
    },
  });
}

const pendingReforge = {
  instanceId: 0,
  offeredStat: { stat: "armor", value: 3 },
} as const;

type Check = (state: RunState) => { readonly ok: boolean };

const CHECKS: readonly (readonly [string, readonly RunPhase[], Check])[] = [
  ["canBuyShopOffer", ["shop"], (state) => canBuyShopOffer(state, 0)],
  ["canRerollShop", ["shop"], (state) => canRerollShop(state)],
  ["canBuyPotion", ["shop"], (state) => canBuyPotion(state, "lucDan")],
  ["canEnhanceSlot", ["forge"], (state) => canEnhanceSlot(state, "hat")],
  ["canSocketGem", ["forge"], (state) => canSocketGem(state, 0, 1, "moc-1")],
  ["canRemoveGem", ["forge"], (state) => canRemoveGem(state, 0, 0)],
  ["canChangeElement", ["forge"], (state) => canChangeElement(state, 0, "moc")],
  ["canReforgeGear", ["forge"], (state) => canReforgeGear(state, 0)],
  [
    "canResolveReforge",
    ["forge"],
    (state) => canResolveReforge({ ...state, pendingReforge }),
  ],
  ["canSellGear", ["shop", "forge"], (state) => canSellGear(state, 1)],
];

describe("phase guards", () => {
  test.each(CHECKS)("%s only passes in %j", (_, allowed, check) => {
    for (const phase of RUN_PHASES) {
      expect(check(ready(phase))).toMatchObject(
        allowed.includes(phase)
          ? { ok: true }
          : { ok: false, reason: "wrongPhase" },
      );
    }
  });

  test.each(["combat", "gameOver"] as const)(
    "rejects a command during %s without changing state",
    (phase) => {
      const state = deepFreeze(ready(phase));
      const result = rerollShop(state);
      expect(result.state).toBe(state);
      expect(result.events).toEqual([
        {
          type: "commandRejected",
          command: "rerollShop",
          reason: "wrongPhase",
        },
      ]);
    },
  );
});
