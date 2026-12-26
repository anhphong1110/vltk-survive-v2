import type { RunState } from "../../src/contracts/index.ts";
import {
  createHuyenLoiContent,
  createRealGear,
  Run,
} from "../../src/sim/index.ts";
import { gear, inventoryWith } from "./inventory.fixtures.ts";
import { runState, SEED } from "./runState.fixtures.ts";

export const WORN_SWORD = gear(1, "gear:thietKiem", "kim", "rare", [
  "kim-1",
  null,
]);
export const BAG_ROBE = gear(2, "gear:voBao", "thuy");

export function campState(overrides: Partial<RunState> = {}): RunState {
  return runState({
    ...inventoryWith([WORN_SWORD], [BAG_ROBE], { gems: ["moc-1"] }),
    ...overrides,
  });
}

export function campRun(restore: RunState): Run {
  const content = createHuyenLoiContent();
  return new Run({
    seed: SEED,
    content,
    loadout: createRealGear(content),
    restore,
  });
}
