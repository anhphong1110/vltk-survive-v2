import { SECTS, type CodexSave, type MetaSave } from "../../src/contracts/index.ts";
import { RELIC_SPECS } from "../../src/data/gear/relics.ts";
import type { ContentEffect, RunModifier } from "../../src/data/schema.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import {
  createSaveStore,
  MemoryStorageAdapter,
  type SaveStore,
} from "../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
} from "../../src/sim/index.ts";
import { AppModel } from "../../src/view-models/app/appModel.ts";
import { codexVm } from "../../src/view-models/codex/codexVm.ts";

const LOWER_IS_BETTER: ReadonlySet<RunModifier> = new Set([
  "rerollCostPct",
  "shopPricePct",
  "damageTakenPct",
  "dashCooldownPct",
]);

export function emptyStore(): SaveStore {
  return createSaveStore(new MemoryStorageAdapter());
}

function fullCodex(): CodexSave {
  const empty = emptyStore();
  const vm = codexVm(
    empty.load("codex").data,
    empty.load("meta").data,
    empty.load("history").data,
  );
  const idsOf = (tabId: string) =>
    vm.tabs
      .find((tab) => tab.id === tabId)!
      .sections.flatMap((section) => section.entries.map((entry) => entry.id));
  return {
    hostiles: idsOf("hostiles"),
    gear: idsOf("gear").filter((id) => id.startsWith("gear:")),
    skills: idsOf("skills"),
    events: idsOf("events").filter((id) => !id.startsWith("relic:")),
  } as CodexSave;
}

export function fullyUnlockedStore(): {
  readonly store: SaveStore;
  readonly codex: CodexSave;
} {
  const codex = fullCodex();
  const store = emptyStore();
  const fullMeta: MetaSave = {
    unlockedSects: [...SECTS],
    unlockedRelics: RELIC_SPECS.map((relic) => relic.id),
    highestBossWaveDefeated: 30,
  };
  store.save("codex", codex);
  store.save("meta", fullMeta);
  return { store, codex };
}

export function startingStateWith(store: SaveStore) {
  const session = new WaveSession(
    1,
    createSimulatedGear(createGameContent()),
  );
  const model = new AppModel({
    session,
    store,
    touch: false,
    nextSeed: () => 11,
    applyAutoAim: () => {},
  });
  model.dispatch({ type: "newRun" });
  model.dispatch({ type: "chooseSect", sectId: "huyenLoi" });
  const { run } = session;
  const stats = { autoAim: true, fps: 60, drawCalls: 0 };
  return {
    checkpoint: run.checkpoint(),
    goldHeld: run.goldHeld,
    maxHp: run.maxHp,
    hud: model.view(stats).hud,
  };
}

export function permanentStartDifferences(): string[] {
  const empty = startingStateWith(emptyStore());
  const full = startingStateWith(fullyUnlockedStore().store);
  return (Object.keys(empty) as (keyof typeof empty)[]).filter(
    (key) => JSON.stringify(empty[key]) !== JSON.stringify(full[key]),
  );
}

function isUpside(effect: ContentEffect): boolean {
  if (effect.kind === "triggered") return true;
  if (effect.kind !== "runModifier") return false;
  return LOWER_IS_BETTER.has(effect.modifier)
    ? effect.value < 0
    : effect.value > 0;
}

function isDownside(effect: ContentEffect): boolean {
  return effect.kind === "runModifier" && !isUpside(effect);
}

export function relicSidegrades(): {
  readonly total: number;
  readonly sidegrades: number;
} {
  const sidegrades = RELIC_SPECS.filter(
    ({ benefits, drawbacks }) =>
      benefits.length > 0 &&
      drawbacks.length > 0 &&
      benefits.every(isUpside) &&
      drawbacks.every(isDownside),
  );
  return { total: RELIC_SPECS.length, sidegrades: sidegrades.length };
}
