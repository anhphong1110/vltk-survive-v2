import { createHudVm, type BossVm, type HudVm } from "./hudVm.ts";

const HUD_FIELDS = [
  "hp",
  "maxHp",
  "shield",
  "level",
  "xp",
  "xpNeeded",
  "stage",
  "stageCount",
  "zone",
  "elementId",
  "waveRatio",
  "bossStage",
  "subWave",
  "subWaveCount",
  "waveLabel",
  "remainingLabel",
  "stageCleared",
  "gold",
  "skillPoints",
  "autoAim",
  "showPerf",
  "fps",
  "drawCalls",
  "legendaries",
] as const;
const COOLDOWN_FIELDS = ["seconds", "ratio", "peakSeconds"] as const;
const SKILL_FIELDS = [
  ...COOLDOWN_FIELDS,
  "skillId",
  "elementId",
  "name",
  "glyph",
  "level",
  "variant",
  "seal",
] as const;
const BUFF_FIELDS = [
  ...SKILL_FIELDS,
  "activeSeconds",
  "activeRatio",
] as const;
const CUE_FIELDS = ["serial", "label"] as const;
const BOSS_FIELDS = [
  "name",
  "phaseName",
  "phase",
  "phaseCount",
  "hpRatio",
] as const;

function copyFields<T>(
  target: T,
  source: Readonly<T>,
  fields: readonly (keyof T)[],
): boolean {
  let changed = false;
  for (let index = 0; index < fields.length; index += 1) {
    const field = fields[index]!;
    if (Object.is(target[field], source[field])) continue;
    target[field] = source[field];
    changed = true;
  }
  return changed;
}

function sameNumbers(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return false;
  }
  return true;
}

function copyBoss(target: BossVm, source: Readonly<BossVm>): boolean {
  const changed = copyFields(target, source, BOSS_FIELDS);
  if (sameNumbers(target.thresholds, source.thresholds)) return changed;
  target.thresholds = source.thresholds;
  return true;
}

export class HudChangeDetector {
  private readonly previous = createHudVm();
  private bossCount = -1;

  changed(hud: Readonly<HudVm>): boolean {
    const { previous } = this;
    let changed = this.bossCount !== hud.bosses.length;
    this.bossCount = hud.bosses.length;
    if (copyFields(previous, hud, HUD_FIELDS)) changed = true;
    if (copyFields(previous.cue, hud.cue, CUE_FIELDS)) changed = true;
    if (copyFields(previous.dash, hud.dash, COOLDOWN_FIELDS)) changed = true;
    for (let index = 0; index < hud.skills.length; index += 1) {
      const slot = previous.skills[index]!;
      if (copyFields(slot, hud.skills[index]!, SKILL_FIELDS)) changed = true;
    }
    for (let index = 0; index < hud.buffs.length; index += 1) {
      const slot = previous.buffs[index]!;
      if (copyFields(slot, hud.buffs[index]!, BUFF_FIELDS)) changed = true;
    }
    for (let index = 0; index < hud.bosses.length; index += 1) {
      const boss = previous.bossPool[index]!;
      if (copyBoss(boss, hud.bosses[index]!)) changed = true;
    }
    return changed;
  }
}
