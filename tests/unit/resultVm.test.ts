import { describe, expect, test } from "vitest";
import { rerollShop } from "../../src/rules/shop.ts";
import { historyVm } from "../../src/view-models/historyVm.ts";
import { historyEntry } from "../../src/view-models/runRecord.ts";
import { resultVm } from "../../src/view-models/resultVm.ts";
import { gear, inventoryWith } from "./inventory.fixtures.ts";
import { createRun, waveResult } from "./report.fixtures.ts";

function playedRun() {
  const run = createRun(42);
  run.wave = 4;
  run.waveResults.push(
    waveResult(1, 40, {
      damageBySkill: { loiTrong: 300 },
      damageTakenBySource: { normal: 30, elite: 10, affix: 0, boss: 0 },
    }),
    waveResult(2, 20, {
      damageBySkill: { loiTrong: 100 },
      damageTakenBySource: { normal: 10, elite: 0, affix: 0, boss: 0 },
    }),
    waveResult(3, 60, {
      damageTakenBySource: { normal: 0, elite: 0, affix: 25, boss: 25 },
    }),
  );
  run.goldEarned = 900;
  run.gold = 200;
  run.goldSpent = 500;
  run.goldSpentBySink = {
    gear: 100,
    enhance: 200,
    gem: 50,
    potion: 30,
    reforge: 120,
    event: 0,
  };
  return run;
}

describe("result view model", () => {
  test("groups gear into four tiers from legendary down", () => {
    const run = playedRun();
    const worn = gear(1, "gear:thietKiem", "kim", "rare");
    const legendary = gear(2, "gear:canLongVan", "hoa", "legendary");
    run.inventory = inventoryWith([worn], [legendary]);
    const groups = resultVm(run).gearGroups;
    expect(
      groups.map((group) => [group.rarity.label, group.items.length]),
    ).toEqual([
      ["Truyền Thuyết", 1],
      ["Hiếm", 1],
      ["Quý", 0],
      ["Thường", 0],
    ]);
    expect(resultVm(run).ring.badges.map((badge) => badge.name)).toEqual([
      "Tam Tài",
      "Viên Mãn",
    ]);
  });

  test("shares skill damage and dps with the skill element", () => {
    const [line] = resultVm(playedRun()).damage;
    expect(line).toMatchObject({
      skillId: "loiTrong",
      damage: 400,
      share: 1,
      dps: 3,
      element: { id: expect.any(String) },
    });
  });

  test("splits damage taken into the four sources", () => {
    const lines = resultVm(playedRun()).damageTaken;
    expect(lines.map(({ label, damage }) => [label, damage])).toEqual([
      ["Quái thường", 40],
      ["Tinh anh", 10],
      ["Affix", 25],
      ["Trùm", 25],
    ]);
    expect(lines[0]!.share).toBeCloseTo(0.4);
  });

  test("reports every gold sink and flags untracked spending", () => {
    const run = playedRun();
    const gold = resultVm(run).gold;
    expect(gold).toMatchObject({ held: 200, earned: 900, spent: 500 });
    expect(gold.sinks.map(({ label, amount }) => [label, amount])).toEqual([
      ["Trang bị", 100],
      ["Cường hóa", 200],
      ["Ngọc", 50],
      ["Đan Dược", 30],
      ["Tái luyện", 120],
      ["Sự kiện", 0],
    ]);
    run.goldSpent = 560;
    expect(resultVm(run).gold.sinks.at(-1)).toMatchObject({
      id: "other",
      amount: 60,
    });
  });

  test("marks the fastest and slowest stage and keeps the seed", () => {
    const vm = resultVm(playedRun());
    expect(vm.times.total).toBe("2:00");
    expect(vm.times.fastest).toMatchObject({ wave: 2, time: "0:20" });
    expect(vm.times.slowest).toMatchObject({ wave: 3, time: "1:00" });
    expect(vm.times.stages.map((stage) => stage.mark)).toEqual([
      null,
      "fastest",
      "slowest",
    ]);
    expect(vm.seed).toBe(42);
    expect(vm.summaryText).toContain("Seed: 42");
  });

  test("lists chosen forks and events", () => {
    const run = playedRun();
    run.journey = {
      ...run.journey,
      routeChoices: [
        {
          afterWave: 5,
          branch: { morphology: "elite", nodeTypes: ["gem", "event"] },
        },
      ],
      seenEvents: ["thuongNhanHacThi"],
    } as typeof run.journey;
    const vm = resultVm(run);
    expect(vm.forks).toEqual(["Sau ải 5: Hẻm Đèn Tắt"]);
    expect(vm.events).toHaveLength(1);
  });

  test("times the stage where the hero fell", () => {
    const run = playedRun();
    Object.assign(run.sim.snapshot, { elapsedSeconds: 15 });
    run.phase = "gameOver";
    const { times } = resultVm(run);
    expect(times.stages.at(-1)).toMatchObject({
      wave: 4,
      time: "0:15",
      mark: "defeated",
    });
    expect(times.total).toBe("2:15");
    expect(times.fastest).toMatchObject({ wave: 2 });

    const [card] = historyVm({ runs: [historyEntry(run, 1)] }).runs;
    expect(card!.times.stages).toEqual(times.stages);
    expect(run.waveResults).toHaveLength(3);
  });

  test("counts shop rerolls under the gear sink", () => {
    const run = createRun(7);
    run.gold = 500;
    run.phase = "shop";
    run.shop = { offers: [], rerollCount: 0 };
    const outcome = rerollShop(run.checkpoint());
    expect(outcome.ok).toBe(true);
    const sinks = outcome.state.goldSpentBySink!;
    expect(sinks.gear).toBeGreaterThan(0);
    expect(sinks.gear).toBe(outcome.state.goldSpent);
    expect(sinks.reforge).toBe(0);
  });
});
