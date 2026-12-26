import type { ElementId } from "../contracts/elements.ts";
import { xpToNext } from "../contracts/hero.ts";
import {
  MAX_ACTIVE_SKILL_SLOTS,
  MAX_BUFF_SKILL_SLOTS,
  SECT_SPECS,
  type SkillId,
  type SkillVariantId,
} from "../contracts/skills.ts";
import { ENTITY_FLAGS, type WorldSnapshot } from "../contracts/snapshot.ts";
import { ALL_BOSSES } from "../data/roster.ts";
import type { Run } from "../sim/run.ts";
import {
  skillElement,
  skillGlyph,
  skillName,
  skillSpec,
  variantLetter,
  zoneName,
} from "./labels.ts";
import { LegendaryMemo, type LegendaryBadgeVm } from "./legendaryVm.ts";

export type { LegendaryBadgeVm };

export const HUD_INTERVAL_MS = 1000 / 12;
export const MAX_HUD_BOSSES = 2;

export interface CooldownVm {
  seconds: number;
  ratio: number;
  peakSeconds: number;
}

export interface SkillSlotVm extends CooldownVm {
  skillId: SkillId | null;
  elementId: ElementId;
  name: string;
  glyph: string;
  level: number;
  variant: "A" | "B" | null;
  seal: string;
}

export interface BuffSlotVm extends SkillSlotVm {
  activeSeconds: number;
  activeRatio: number;
}

export interface BossVm {
  name: string;
  phaseName: string;
  phase: number;
  phaseCount: number;
  hpRatio: number;
  thresholds: readonly number[];
}

export interface HudVm {
  hp: number;
  maxHp: number;
  shield: number;
  level: number;
  xp: number;
  xpNeeded: number;
  stage: number;
  stageCount: number;
  zone: string;
  elementId: ElementId;
  waveRatio: number;
  gold: number;
  autoAim: boolean;
  showPerf: boolean;
  fps: number;
  drawCalls: number;
  legendaries: readonly LegendaryBadgeVm[];
  readonly legendaryMemo: LegendaryMemo;
  readonly bosses: BossVm[];
  readonly bossPool: readonly BossVm[];
  readonly skills: readonly SkillSlotVm[];
  readonly buffs: readonly BuffSlotVm[];
  readonly dash: CooldownVm;
}

export interface HudSource {
  readonly run: Run;
  readonly autoAim: boolean;
  readonly showPerf: boolean;
  readonly fps: number;
  readonly drawCalls: number;
}

function createCooldown(): CooldownVm {
  return { seconds: 0, ratio: 0, peakSeconds: 0 };
}

function createSlot(): SkillSlotVm {
  return {
    ...createCooldown(),
    skillId: null,
    elementId: "tho",
    name: "",
    glyph: "",
    level: 0,
    variant: null,
    seal: "",
  };
}

function createBoss(): BossVm {
  return {
    name: "",
    phaseName: "",
    phase: 1,
    phaseCount: 1,
    hpRatio: 0,
    thresholds: [],
  };
}

export function createHudVm(): HudVm {
  return {
    hp: 0,
    maxHp: 0,
    shield: 0,
    level: 1,
    xp: 0,
    xpNeeded: 1,
    stage: 1,
    stageCount: 1,
    zone: "",
    elementId: "tho",
    waveRatio: 0,
    gold: 0,
    autoAim: false,
    showPerf: false,
    fps: 0,
    drawCalls: 0,
    legendaries: [],
    legendaryMemo: new LegendaryMemo(),
    bosses: [],
    bossPool: Array.from({ length: MAX_HUD_BOSSES }, createBoss),
    skills: Array.from({ length: MAX_ACTIVE_SKILL_SLOTS }, createSlot),
    buffs: Array.from({ length: MAX_BUFF_SKILL_SLOTS }, () => ({
      ...createSlot(),
      activeSeconds: 0,
      activeRatio: 0,
    })),
    dash: createCooldown(),
  };
}

function updateCooldown(vm: CooldownVm, seconds: number): void {
  if (seconds <= 0) {
    vm.seconds = 0;
    vm.ratio = 0;
    vm.peakSeconds = 0;
    return;
  }
  vm.peakSeconds = Math.max(vm.peakSeconds, seconds);
  vm.seconds = Math.ceil(seconds);
  vm.ratio = seconds / vm.peakSeconds;
}

function assignSkill(
  slot: SkillSlotVm,
  skillId: SkillId | null,
  level: number,
  variantId: SkillVariantId | null,
  sectElement: ElementId,
): void {
  if (slot.skillId !== skillId) {
    slot.skillId = skillId;
    slot.name = skillId === null ? "" : skillName(skillId);
    slot.glyph = skillId === null ? "" : skillGlyph(slot.name);
    slot.peakSeconds = 0;
  }
  slot.elementId = skillId === null ? sectElement : skillElement(skillId);
  slot.level = level;
  slot.variant = variantId === null ? null : variantLetter(variantId);
}

export function buffActiveRatio(
  skillId: SkillId,
  remainingSeconds: number,
): number {
  if (remainingSeconds <= 0) return 0;
  const spec = skillSpec(skillId);
  if (spec?.kind !== "buff") return 1;
  return Math.min(1, remainingSeconds / spec.durationSeconds);
}

function sealOf(vm: HudVm, slot: SkillSlotVm): string {
  return slot.skillId === null
    ? ""
    : (vm.legendaryMemo.seals.get(slot.skillId) ?? "");
}

function updateLegendaries(vm: HudVm, { run }: HudSource): void {
  vm.legendaryMemo.update(run.hero, run.inventory);
  vm.legendaries = vm.legendaryMemo.badges;
  for (const slot of vm.skills) slot.seal = sealOf(vm, slot);
  for (const slot of vm.buffs) slot.seal = sealOf(vm, slot);
}

function updateSkills(vm: HudVm, { run }: HudSource): void {
  const { activeSkills, buffSkills } = run.hero;
  const hero = run.sim.snapshot.hero;
  vm.skills.forEach((slot, index) => {
    const learned = activeSkills[index];
    assignSkill(
      slot,
      learned?.skillId ?? null,
      learned?.level ?? 0,
      learned?.variantId ?? null,
      vm.elementId,
    );
    updateCooldown(
      slot,
      learned ? (hero.skillCooldownSeconds[index] ?? 0) : 0,
    );
  });
  vm.buffs.forEach((slot, index) => {
    const learned = buffSkills[index];
    assignSkill(
      slot,
      learned?.skillId ?? null,
      learned?.level ?? 0,
      null,
      vm.elementId,
    );
    updateCooldown(slot, learned ? (hero.buffCooldownSeconds[index] ?? 0) : 0);
    const remaining = learned ? (hero.buffRemainingSeconds[index] ?? 0) : 0;
    slot.activeSeconds = Math.ceil(remaining);
    slot.activeRatio = learned
      ? buffActiveRatio(learned.skillId, remaining)
      : 0;
  });
}

function readBoss(
  boss: BossVm,
  world: Readonly<WorldSnapshot>,
  slot: number,
): void {
  const kindId = world.hostileKinds[world.enemies.kindIndex[slot]!];
  const spec = ALL_BOSSES.find((entry) => entry.id === kindId);
  const hpRatio = world.enemies.hpRatio[slot]!;
  const thresholds = spec?.phaseThresholds ?? [];
  const phaseIndex = thresholds.filter((limit) => hpRatio <= limit).length;
  boss.hpRatio = hpRatio;
  boss.name = spec?.name ?? "Trùm";
  boss.phaseName = spec?.phases[phaseIndex]?.name ?? "";
  boss.phase = phaseIndex + 1;
  boss.phaseCount = thresholds.length + 1;
  boss.thresholds = thresholds;
}

function updateBosses(vm: HudVm, world: Readonly<WorldSnapshot>): void {
  const { enemies } = world;
  const { bosses, bossPool } = vm;
  let count = 0;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (count === bossPool.length) break;
    if ((enemies.flags[slot]! & ENTITY_FLAGS.boss) === 0) continue;
    const boss = bossPool[count]!;
    readBoss(boss, world, slot);
    bosses[count] = boss;
    count += 1;
  }
  bosses.length = count;
}

function isBetweenWaves(run: Run): boolean {
  return (
    run.phase === "shop" ||
    run.phase === "victory" ||
    run.levelUpOffer?.resumePhase === "shop"
  );
}

export function updateHudVm(vm: HudVm, source: HudSource): void {
  const { run } = source;
  const world = run.sim.snapshot;
  const live = isBetweenWaves(run) ? run.hero : world.hero;
  vm.hp = Math.ceil(live.hp);
  vm.maxHp = Math.round(world.hero.maxHp);
  vm.shield = Math.ceil(world.hero.shield);
  vm.level = live.level;
  vm.xp = Math.floor(live.xp);
  vm.xpNeeded = xpToNext(live.level);
  vm.stage = run.wave;
  vm.stageCount = run.waveCount;
  vm.zone = zoneName(run.wave);
  vm.elementId = SECT_SPECS[run.hero.sectId].element;
  vm.waveRatio = isBetweenWaves(run)
    ? 1
    : Math.min(1, Math.max(0, 1 - world.remainingHpRatio));
  vm.gold = Math.floor(run.goldHeld);
  vm.autoAim = source.autoAim;
  vm.showPerf = source.showPerf;
  vm.fps = source.showPerf ? source.fps : 0;
  vm.drawCalls = source.showPerf ? source.drawCalls : 0;
  updateBosses(vm, world);
  updateSkills(vm, source);
  updateLegendaries(vm, source);
  updateCooldown(vm.dash, world.hero.dashCooldownSeconds);
}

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
  "gold",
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
