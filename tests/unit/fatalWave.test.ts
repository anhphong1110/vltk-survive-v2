import type { VNode } from "preact";
import { describe, expect, test } from "vitest";
import {
  SIM_TICK_HZ,
  type SimInput,
  type WaveResult,
} from "../../src/contracts/index.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
  Run,
  startingHero,
} from "../../src/sim/index.ts";
import { StageList } from "../../src/ui/report/RunLists.tsx";
import { GameSaves } from "../../src/view-models/app/gameSaves.ts";
import { historyVm } from "../../src/view-models/report/historyVm.ts";
import { resultVm } from "../../src/view-models/report/resultVm.ts";
import {
  createRun,
  historyEntry,
  storeWith,
  waveResult,
} from "./report.fixtures.ts";

const IDLE: SimInput = {
  moveX: 0,
  moveZ: 0,
  aimX: 0,
  aimZ: 1,
  autoAim: true,
  aimAssist: false,
  dash: false,
  buffSlot0: false,
  buffSlot1: false,
};

function fallenRun(): Run {
  const content = createGameContent();
  const run = new Run({
    seed: 5,
    content,
    loadout: createSimulatedGear(content),
    hero: { ...startingHero("huyenLoi"), hp: 1 },
  });
  for (let tick = 0; tick < 300 * SIM_TICK_HZ; tick += 1) {
    run.autoResolveLevelUps();
    if (run.phase !== "combat") break;
    run.step(IDLE);
  }
  return run;
}

function texts(node: unknown): string {
  if (Array.isArray(node)) return node.map(texts).join("");
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (typeof node !== "object" || node === null) return "";
  return texts((node as VNode<{ children?: unknown }>).props.children);
}

const ELITE_DEATH: Partial<WaveResult> = {
  died: true,
  goldEarned: 40,
  damageBySkill: { loiTrong: 60 },
  damageTakenBySource: { normal: 0, elite: 90, affix: 0, boss: 0 },
};

describe("fatal wave result", () => {
  test("is recorded once with the partial time and damage taken", () => {
    const run = fallenRun();
    expect(run.phase).toBe("gameOver");
    expect(run.waveResults).toHaveLength(1);
    const [fatal] = run.waveResults;
    expect(fatal).toMatchObject({ wave: 1, died: true });
    expect(fatal!.clearSeconds).toBeGreaterThan(0);
    expect(fatal!.clearSeconds).toBe(run.sim.snapshot.elapsedSeconds);
    const sources = Object.values(fatal!.damageTakenBySource!);
    expect(sources.reduce((sum, value) => sum + value, 0)).toBeGreaterThan(0);
    run.step(IDLE);
    expect(run.waveResults).toHaveLength(1);
  });

  test("is not marked on cleared waves", () => {
    expect(waveResult(1, 30).died).toBeUndefined();
  });

  test("is counted once on the result screen", () => {
    const run = createRun(11);
    run.wave = 2;
    run.phase = "gameOver";
    run.goldEarned = 100;
    run.waveResults.push(
      waveResult(1, 30, {
        damageBySkill: { loiTrong: 40 },
        damageTakenBySource: { normal: 10, elite: 0, affix: 0, boss: 0 },
      }),
      waveResult(2, 20, ELITE_DEATH),
    );
    const vm = resultVm(run);
    expect(vm.damage[0]).toMatchObject({ damage: 100, dps: 2 });
    expect(vm.damageTaken.map((line) => line.damage)).toEqual([10, 90, 0, 0]);
    expect(vm.gold.earned).toBe(140);
    expect(vm.times.total).toBe("0:50");
    expect(vm.times.stages.map((stage) => stage.mark)).toEqual([null, "died"]);
  });

  test("never counts as the fastest or slowest stage", () => {
    const vm = historyVm({
      runs: [
        historyEntry(1, {
          waveResults: [
            waveResult(1, 30),
            waveResult(2, 50),
            waveResult(3, 5, ELITE_DEATH),
          ],
        }),
      ],
    });
    const { times } = vm.runs[0]!;
    expect(times.fastest).toMatchObject({ wave: 1 });
    expect(times.slowest).toMatchObject({ wave: 2 });
    expect(times.total).toBe("1:25");
  });

  test("shows the fatal stage time in history even when it is the only one", () => {
    const run = fallenRun();
    const saves = new GameSaves(createSaveStore(new MemoryStorageAdapter()));
    saves.recordRunComplete(run, 1000);
    const [entry] = saves.loadHistory().runs;
    expect(entry!.waveResults).toMatchObject([{ wave: 1, died: true }]);
    const { times } = historyVm(saves.loadHistory()).runs[0]!;
    expect(times.fastest).toBeNull();
    expect(times.slowest).toBeNull();
    expect(times.stages).toHaveLength(1);
    expect(times.stages[0]).toMatchObject({ wave: 1, mark: "died" });
    expect(texts(StageList({ times }))).toContain(
      `Gục · ${times.stages[0]!.time}`,
    );
  });

  test("does not unlock the boss that killed the hero", () => {
    const saves = new GameSaves(createSaveStore(new MemoryStorageAdapter()));
    const run = createRun(12);
    run.waveResults.push(waveResult(10, 40, { died: true }));
    saves.recordBossKills(run);
    expect(saves.loadMeta().highestBossWaveDefeated).toBe(0);
    run.waveResults.length = 0;
    run.waveResults.push(waveResult(10, 40));
    saves.recordBossKills(run);
    expect(saves.loadMeta().highestBossWaveDefeated).toBe(10);
  });

  test("round trips through the save codec and rejects a bad flag", () => {
    const load = (died: unknown) =>
      storeWith("history", {
        runs: [
          historyEntry(1, {
            waveResults: [waveResult(1, 30, { died } as Partial<WaveResult>)],
          }),
        ],
      }).load("history");
    expect(load(true).data.runs[0]!.waveResults[0]!.died).toBe(true);
    expect(load("yes").data.runs).toEqual([]);
  });
});
