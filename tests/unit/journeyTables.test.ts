import { readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { ROUTE_FORKS } from "../../src/contracts/index.ts";
import { EVENT_SPECS } from "../../src/data/events.ts";
import { ROUTE_SPECS } from "../../src/data/routes.ts";
import type {
  EventCost,
  RewardOutcome,
} from "../../src/data/schema/routes.ts";
import { ALL_SKILL_SPECS } from "../../src/data/skills/catalog.ts";

const hp = (maxHpPct: number): EventCost => ({ kind: "hp", maxHpPct });
const price = (budgetPct: number, goldCap?: number): EventCost =>
  goldCap === undefined
    ? { kind: "gold", budgetPct }
    : { kind: "gold", budgetPct, goldCap };

const gold = (budgetPct: number, maxGold?: number): RewardOutcome =>
  maxGold === undefined
    ? { kind: "gold", budgetPct }
    : { kind: "gold", budgetPct, maxGold };
const gem = (tier: 1 | 2 | 3): RewardOutcome => ({
  kind: "gem",
  tier,
  count: 1,
});
const enhance: RewardOutcome = { kind: "enhanceLowestSlot", levels: 1 };
const rest: RewardOutcome = { kind: "heal", maxHpPct: 0.25 };
const rare: RewardOutcome = { kind: "gear", rarity: "rare", slot: null };
const level: RewardOutcome = { kind: "levelUp", count: 1 };
const potion = (potionId: "huyetDan" | "thietDan"): RewardOutcome => ({
  kind: "potion",
  potionId,
  count: 1,
});

test("locks the six forks", () => {
  const forks = ROUTE_SPECS.map((spec) => [
    spec.afterWave,
    ...spec.branches.map((branch) => [
      branch.name,
      branch.morphology,
      branch.nodeTypes.join(" "),
      branch.rewards,
    ]),
  ]);

  expect(ROUTE_FORKS.map((fork) => fork.afterWave)).toEqual(
    forks.map(([afterWave]) => afterWave),
  );
  expect(forks).toEqual([
    [
      2,
      ["Trúc Kính", "swarm", "gold forge", [gold(0.25), enhance]],
      ["Sơn Trại Tiền Đồn", "elite", "event rest", [rest]],
    ],
    [
      5,
      ["Quan Đạo", "standard", "gold rest", [gold(0.4), rest]],
      ["Hẻm Đèn Tắt", "elite", "gem event", [gem(1)]],
    ],
    [
      10,
      ["Chợ Đêm", "swarm", "gold event", [gold(0.25)]],
      ["Võ Quán Cũ", "elite", "forge rest", [enhance, rest]],
    ],
    [
      15,
      ["Đèo Tuyết", "standard", "forge event", [enhance]],
      ["Hang Băng", "elite", "gem rest", [gem(2), rest]],
    ],
    [
      20,
      ["Bãi Lang", "swarm", "gold forge", [gold(0.25), enhance]],
      ["Cổng Ma Điện", "elite", "gem event", [gem(2)]],
    ],
    [
      25,
      ["Hành Lang Dung Nham", "standard", "event rest", [rest]],
      ["Điện Vô Diện", "elite", "gem gold", [gem(3), gold(0.25)]],
    ],
  ]);
});

test("locks the nine events", () => {
  const events = EVENT_SPECS.map((spec) => [
    spec.id,
    spec.firstWave,
    ...spec.choices.map((choice) => [choice.id, choice.costs, choice.gains]),
  ]);
  const decline = ["tuChoi", [], []];

  expect(events).toEqual([
    [
      "thuongNhanHacThi",
      10,
      ["muaDo", [price(0.7, 340), hp(0.1)], [rare]],
      ["muaNgoc", [price(0.5, 220)], [gem(2)]],
      decline,
    ],
    [
      "tanQuyenCamThuat",
      2,
      ["luyen", [hp(0.35)], [level]],
      ["banQuyen", [], [gold(0.2)]],
      decline,
    ],
    [
      "hoTongTieuCuc",
      2,
      ["duongHiem", [hp(0.3)], [gold(0.7, 175)]],
      ["duongVong", [hp(0.1)], [gold(0.3)]],
      decline,
    ],
    [
      "tyThiCaoNhan",
      2,
      [
        "tyVo",
        [hp(0.35)],
        [
          {
            kind: "zoneTieredWeapon",
            earlyRarity: "uncommon",
            lateRarity: "rare",
          },
        ],
      ],
      ["xinChiDiem", [hp(0.2)], [enhance]],
      decline,
    ],
    [
      "batQuaiTran",
      2,
      ["sinhMon", [hp(0.2)], [potion("huyetDan")]],
      ["kinhMon", [hp(0.35)], [gem(1)]],
      decline,
    ],
    [
      "suoiLinhDuoc",
      2,
      [
        "uongNuoc",
        [],
        [{ kind: "heal", maxHpPct: 0.3, fullHpMaxHpBonus: 30 }],
      ],
      ["luyenDan", [price(0.2)], [potion("thietDan")]],
      decline,
    ],
    [
      "homDoBiNguyen",
      10,
      ["phaAn", [hp(0.45)], [rare]],
      ["thaoDai", [hp(0.25)], [enhance]],
      decline,
    ],
    [
      "anSiTruyenCong",
      10,
      ["baiSu", [price(0.55, 240)], [level]],
      ["thienDinh", [hp(0.5)], [{ kind: "randomManual" }]],
      decline,
    ],
    [
      "khoBauHoangPhe",
      15,
      [
        "xongVao",
        [hp(0.5), price(0.35)],
        [{ kind: "gear", rarity: "legendary", slot: null }],
      ],
      ["nhatNgoai", [hp(0.08)], [gold(0.55, 74)]],
      decline,
    ],
  ]);
});

test("lists every sect skill file in the manual eligibility catalog", async () => {
  const folder = new URL("../../src/data/skills/", import.meta.url);
  const files = readdirSync(folder).filter(
    (file) => file !== "catalog.ts" && file !== "skillTree.ts",
  );
  const modules = await Promise.all(
    files.map(
      (file): Promise<Record<string, typeof ALL_SKILL_SPECS>> =>
        import(new URL(file, folder).pathname),
    ),
  );
  const declared = modules.flatMap((module) => Object.values(module).flat());

  expect(ALL_SKILL_SPECS.map((spec) => spec.id).sort()).toEqual(
    declared.map((spec) => spec.id).sort(),
  );
});
