import type { GearSlot, StatId } from "../../contracts/index.ts";
import type {
  GemSpec,
  ReforgeLineSpec,
  ReforgePoolSpec,
} from "../schema.ts";

export const GEM_SPECS: readonly GemSpec[] = [
  {
    element: "kim",
    name: "Kim Tinh Thạch",
    stat: "critChance",
    valueByTier: [0.03, 0.055, 0.09],
  },
  {
    element: "moc",
    name: "Thanh Mộc Ngọc",
    stat: "lifeStealPct",
    valueByTier: [0.01, 0.018, 0.03],
  },
  {
    element: "thuy",
    name: "Lam Thủy Ngọc",
    stat: "maxHp",
    valueByTier: [25, 45, 75],
  },
  {
    element: "hoa",
    name: "Xích Hỏa Ngọc",
    stat: "damagePct",
    valueByTier: [0.05, 0.09, 0.15],
  },
  {
    element: "tho",
    name: "Hoàng Thổ Ngọc",
    stat: "armor",
    valueByTier: [4, 7, 12],
  },
];

function line(stat: StatId, min: number, max: number): ReforgeLineSpec {
  return { stat, min, max };
}

function pool(
  slot: GearSlot,
  lines: readonly ReforgeLineSpec[],
): ReforgePoolSpec {
  return { slot, lines };
}

export const REFORGE_POOL_SPECS: readonly ReforgePoolSpec[] = [
  pool("weapon", [
    line("damagePct", 0.04, 0.1),
    line("critChance", 0.02, 0.05),
    line("attackSpeedPct", 0.03, 0.08),
    line("armorPen", 0.04, 0.1),
  ]),
  pool("robe", [
    line("maxHp", 15, 40),
    line("armor", 2, 6),
    line("lifeStealPct", 0.005, 0.015),
  ]),
  pool("hat", [
    line("critChance", 0.02, 0.05),
    line("damagePct", 0.03, 0.07),
    line("maxHp", 10, 30),
  ]),
  pool("boots", [
    line("moveSpeedPct", 0.03, 0.08),
    line("attackSpeedPct", 0.03, 0.07),
    line("armor", 2, 5),
  ]),
  pool("charm", [
    line("damagePct", 0.03, 0.08),
    line("critChance", 0.02, 0.05),
    line("pickupRadiusPct", 0.1, 0.25),
    line("maxHp", 10, 30),
  ]),
];
