import { describe, expect, test } from "vitest";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import { GameSaves } from "../../src/view-models/app/gameSaves.ts";
import { historyVm, visibleRuns } from "../../src/view-models/report/historyVm.ts";
import { gear, inventoryWith } from "./inventory.fixtures.ts";
import { createRun, historyEntry, storeWith } from "./report.fixtures.ts";

function finishedRun(seed: number) {
  const run = createRun(seed);
  const sword = gear(1, "gear:thietKiem", "kim", "rare");
  run.inventory = inventoryWith([sword]);
  run.journey = { ...run.journey, seenEvents: ["thuongNhanHacThi"] };
  run.defeatedBy = "traiChuHacLam";
  run.phase = "gameOver";
  return run;
}

describe("history view model", () => {
  test("lists at most twenty runs, newest first", () => {
    const runs = Array.from({ length: 25 }, (_, i) => historyEntry(i + 1));
    const vm = historyVm({ runs });
    expect(vm.runs).toHaveLength(20);
    expect(vm.runs[0]!.seed).toBe(250);
    expect(vm.runs.at(-1)!.seed).toBe(60);
  });

  test("filters to victories", () => {
    const vm = historyVm({
      runs: [historyEntry(2, { victory: true }), historyEntry(1)],
    });
    expect(visibleRuns(vm, false)).toHaveLength(2);
    expect(visibleRuns(vm, true).map((run) => run.victory)).toEqual([true]);
  });

  test("details gear, skills and stage times of a run", () => {
    const [saved, legacy] = historyVm({
      runs: [
        historyEntry(2, {
          skills: [{ skillId: "loiTrong", level: 3, variantId: null }],
        }),
        historyEntry(1),
      ],
    }).runs;
    expect(saved!.gear.map((item) => item.name)).toHaveLength(1);
    expect(saved!.skills).toMatchObject([{ skillId: "loiTrong", level: 3 }]);
    expect(saved!.times.stages.map((stage) => stage.time)).toEqual([
      "0:30",
      "0:50",
    ]);
    expect(legacy!.skills).toEqual([]);
  });
});

describe("recording finished runs", () => {
  test("persists codex discoveries and history once per run", () => {
    const storage = new MemoryStorageAdapter();
    const saves = new GameSaves(createSaveStore(storage));
    const run = finishedRun(7);
    saves.recordRunComplete(run, 1000);
    saves.recordRunComplete(run, 2000);
    const reloaded = new GameSaves(createSaveStore(storage));
    expect(reloaded.loadCodex()).toMatchObject({
      gear: ["gear:thietKiem"],
      events: ["thuongNhanHacThi"],
      skills: [run.hero.activeSkills[0]!.skillId],
    });
    expect(reloaded.loadCodex().hostiles).toContain("traiChuHacLam");
    const { runs } = reloaded.loadHistory();
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      finishedAtMs: 1000,
      seed: 7,
      victory: false,
      skills: [{ level: 1 }],
    });
  });

  test("prepends to old saves without skills and keeps twenty", () => {
    const old = Array.from({ length: 20 }, (_, i) => historyEntry(20 - i));
    const saves = new GameSaves(storeWith("history", { runs: old }));
    expect(saves.loadHistory().runs).toHaveLength(20);
    saves.recordRunComplete(finishedRun(9), 100);
    const { runs } = saves.loadHistory();
    expect(runs).toHaveLength(20);
    expect(runs[0]!.seed).toBe(9);
    expect(runs.at(-1)!.finishedAtMs).toBe(2);
  });
});
