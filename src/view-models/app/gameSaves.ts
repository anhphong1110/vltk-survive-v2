import { isBossWave } from "../../contracts/waves.ts";
import { SECTS, SECT_SPECS } from "../../contracts/skills.ts";
import type { RunPhase, RunState } from "../../contracts/run.ts";
import type {
  CodexSave,
  HistorySave,
  MetaSave,
  SettingsSave,
} from "../../contracts/storage.ts";
import { INTERMISSION_PHASES } from "../../rules/actions.ts";
import { newestRuns } from "../../save/codecs.ts";
import type { SaveResult, SaveStore } from "../../save/store.ts";
import type { Run } from "../../sim/run.ts";
import { historyEntry, mergeCodex } from "./runRecord.ts";

export const SAVE_ERROR_TEXT =
  "Không lưu được vào trình duyệt. Tiến độ chỉ giữ tới khi đóng trang.";

export const UNUSABLE_SAVE_TEXT =
  "Ván đã lưu bị hỏng hoặc không còn dùng được nên không thể chơi tiếp.";

const CLEARED_PHASES: readonly RunPhase[] = [
  ...INTERMISSION_PHASES,
  "pathMap",
  "event",
  "rest",
];

export const HISTORY_VIEW_LIMIT = 20;

function stageToPlay(state: RunState): number {
  const cleared = CLEARED_PHASES.includes(
    state.levelUpOffer?.resumePhase ?? state.phase,
  );
  return cleared ? state.wave + 1 : state.wave;
}

export class GameSaves {
  error: string | null = null;
  notice: string | null = null;
  savedStage: number | null;
  private writtenRun: string | null = null;
  private readonly recorded = new WeakSet<Run>();

  constructor(private readonly store: SaveStore) {
    const state = this.loadRun();
    this.savedStage = state === null ? null : stageToPlay(state);
  }

  loadSettings(touch: boolean): SettingsSave {
    const { status, data } = this.store.load("settings");
    return status === "empty" ? { ...data, autoAim: touch } : data;
  }

  saveSettings(settings: SettingsSave): void {
    this.track(this.store.save("settings", settings));
  }

  loadMeta(): MetaSave {
    return this.store.load("meta").data;
  }

  loadCodex(): CodexSave {
    return this.store.load("codex").data;
  }

  loadHistory(): HistorySave {
    return newestRuns(this.store.load("history").data, HISTORY_VIEW_LIMIT);
  }

  recordRunComplete(run: Run, nowMs: number = Date.now()): void {
    if (this.recorded.has(run)) return;
    const codex = this.store.save("codex", mergeCodex(this.loadCodex(), run));
    const { runs } = this.loadHistory();
    const history = this.store.save(
      "history",
      newestRuns(
        { runs: [historyEntry(run, nowMs), ...runs] },
        HISTORY_VIEW_LIMIT,
      ),
    );
    if (codex.ok && history.ok) this.recorded.add(run);
    else this.error = SAVE_ERROR_TEXT;
  }

  loadRun(): RunState | null {
    const { status, data } = this.store.load("runInProgress");
    if (status === "corrupt" || status === "unsupported") {
      this.notice = UNUSABLE_SAVE_TEXT;
    }
    return data;
  }

  saveRun(run: Run): void {
    const state = run.checkpoint();
    const text = JSON.stringify(state);
    if (text !== this.writtenRun) {
      const result = this.store.save("runInProgress", state);
      this.track(result);
      this.writtenRun = result.ok ? text : null;
    }
    this.savedStage = stageToPlay(state);
    this.notice = null;
  }

  forgetWrittenRun(): void {
    this.writtenRun = null;
  }

  clearRun(): void {
    this.track(this.store.clear("runInProgress"));
    this.writtenRun = null;
    this.savedStage = null;
  }

  rejectRun(): void {
    this.clearRun();
    this.notice = UNUSABLE_SAVE_TEXT;
  }

  recordBossKills(run: Run): void {
    const bossWave = run.waveResults
      .filter((result) => !result.died)
      .map((result) => result.wave)
      .filter(isBossWave)
      .at(-1);
    if (bossWave === undefined) return;
    const meta = this.loadMeta();
    if (bossWave <= meta.highestBossWaveDefeated) return;
    const unlocked = SECTS.filter((sect) => {
      const wave = SECT_SPECS[sect].unlockedByBossWave;
      return wave !== null && wave <= bossWave;
    });
    this.track(
      this.store.save("meta", {
        ...meta,
        highestBossWaveDefeated: bossWave,
        unlockedSects: [...new Set([...meta.unlockedSects, ...unlocked])],
      }),
    );
  }

  private track(result: SaveResult): void {
    this.error = result.ok ? null : SAVE_ERROR_TEXT;
  }
}
