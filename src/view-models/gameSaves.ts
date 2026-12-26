import { isBossWave } from "../contracts/waves.ts";
import { SECTS, SECT_SPECS } from "../contracts/skills.ts";
import type { RunState } from "../contracts/run.ts";
import type { MetaSave, SettingsSave } from "../contracts/storage.ts";
import type { SaveResult, SaveStore } from "../save/store.ts";
import type { Run } from "../sim/run.ts";

export const SAVE_ERROR_TEXT =
  "Không lưu được vào trình duyệt. Tiến độ chỉ giữ tới khi đóng trang.";

export class GameSaves {
  error: string | null = null;
  savedStage: number | null;

  constructor(private readonly store: SaveStore) {
    this.savedStage = this.loadRun()?.wave ?? null;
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

  loadRun(): RunState | null {
    return this.store.load("runInProgress").data;
  }

  saveRun(run: Run): void {
    const state = run.checkpoint();
    this.track(this.store.save("runInProgress", state));
    this.savedStage = state.wave;
  }

  clearRun(): void {
    this.track(this.store.clear("runInProgress"));
    this.savedStage = null;
  }

  recordBossKills(run: Run): void {
    const bossWave = run.waveResults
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
