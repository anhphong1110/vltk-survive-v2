import { describe, expect, test } from "vitest";
import type { CodexSave, MetaSave } from "../../src/contracts/index.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import { codexVm, UNKNOWN_NAME } from "../../src/view-models/codex/codexVm.ts";
import { historyEntry, waveResult } from "./report.fixtures.ts";

const store = createSaveStore(new MemoryStorageAdapter());
const EMPTY = store.load("codex").data;
const META: MetaSave = store.load("meta").data;
const NO_HISTORY = { runs: [] };

function entries(codex: CodexSave) {
  return codexVm(codex, META, NO_HISTORY).tabs.flatMap((tab) =>
    tab.sections.flatMap((section) => section.entries),
  );
}

describe("codex view model", () => {
  test("has the four tabs of the codex save", () => {
    const vm = codexVm(EMPTY, META, NO_HISTORY);
    expect(vm.tabs.map((tab) => tab.label)).toEqual([
      "Quái",
      "Trang bị",
      "Kỹ năng",
      "Biến cố",
    ]);
    expect(vm.total).toBe(vm.tabs.reduce((sum, tab) => sum + tab.total, 0));
    expect(vm.affixes.length).toBeGreaterThan(0);
  });

  test("hides unseen entries without spoilers", () => {
    const hidden = entries(EMPTY).filter((entry) => !entry.seen);
    expect(hidden.length).toBeGreaterThan(0);
    for (const entry of hidden) {
      expect(entry.name).toBe(UNKNOWN_NAME);
      expect(entry.lines).toEqual([]);
      expect(entry.elements).toEqual([]);
      expect(entry.template).toBeNull();
    }
  });

  test("reveals seen entries and shows gear as a template", () => {
    const codex: CodexSave = {
      hostiles: ["traiChuHacLam"],
      gear: ["gear:canLongVan"],
      skills: ["loiTrong"],
      events: ["thuongNhanHacThi"],
    };
    const vm = codexVm(codex, META, NO_HISTORY);
    expect(vm.tabs.map((tab) => tab.seen > 0)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    const gear = entries(codex).find((entry) => entry.id === "gear:canLongVan")!;
    expect(gear.name).not.toBe(UNKNOWN_NAME);
    expect(gear.template).toMatchObject({ label: "Mẫu" });
    expect(gear.template).not.toHaveProperty("enhance");
    expect(gear.template).not.toHaveProperty("sockets");
    expect(gear.template!.legendary).not.toBeNull();
  });

  test("computes records from history", () => {
    const win = (at: number, seconds: number) =>
      historyEntry(at, {
        victory: true,
        waveResults: [waveResult(1, seconds)],
      });
    const { records } = codexVm(EMPTY, META, {
      runs: [win(3, 900), win(2, 600), historyEntry(1)],
    });
    expect(records).toMatchObject({ runs: 3, wins: 2 });
    expect(records.winRate).toBeCloseTo(2 / 3);
    expect(records.fastest.map((row) => row.time)).toEqual(["10:00", null]);
  });
});
