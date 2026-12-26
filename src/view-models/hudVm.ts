import { xpToNext } from "../contracts/hero.ts";
import {
  MAX_ACTIVE_SKILL_SLOTS,
  MAX_BUFF_SKILL_SLOTS,
  type SkillId,
  type SkillVariantId,
} from "../contracts/skills.ts";
import { ENTITY_FLAGS, type WorldSnapshot } from "../contracts/snapshot.ts";
import { ALL_BOSSES } from "../data/roster.ts";
import type { Run } from "../sim/run.ts";
import {
  skillGlyph,
  skillName,
  variantLetter,
  zoneName,
} from "./labels.ts";

export const HUD_INTERVAL_MS = 1000 / 12;

export interface CooldownVm {
  seconds: number;
  ratio: number;
  peakSeconds: number;
}

export interface SkillSlotVm extends CooldownVm {
  skillId: SkillId | null;
  name: string;
  glyph: string;
  level: number;
  variant: "A" | "B" | null;
}

export interface BuffSlotVm extends SkillSlotVm {
  activeSeconds: number;
}

export interface BossVm {
  visible: boolean;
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
  waveRatio: number;
  gold: number;
  autoAim: boolean;
  showPerf: boolean;
  fps: number;
  drawCalls: number;
  readonly boss: BossVm;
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
    name: "",
    glyph: "",
    level: 0,
    variant: null,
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
    waveRatio: 0,
    gold: 0,
    autoAim: false,
    showPerf: false,
    fps: 0,
    drawCalls: 0,
    boss: {
      visible: false,
      name: "",
      phaseName: "",
      phase: 1,
      phaseCount: 1,
      hpRatio: 0,
      thresholds: [],
    },
    skills: Array.from({ length: MAX_ACTIVE_SKILL_SLOTS }, createSlot),
    buffs: Array.from({ length: MAX_BUFF_SKILL_SLOTS }, () => ({
      ...createSlot(),
      activeSeconds: 0,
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
): void {
  if (slot.skillId !== skillId) {
    slot.skillId = skillId;
    slot.name = skillId === null ? "" : skillName(skillId);
    slot.glyph = skillId === null ? "" : skillGlyph(slot.name);
    slot.peakSeconds = 0;
  }
  slot.level = level;
  slot.variant = variantId === null ? null : variantLetter(variantId);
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
    );
    updateCooldown(
      slot,
      learned ? (hero.skillCooldownSeconds[index] ?? 0) : 0,
    );
  });
  vm.buffs.forEach((slot, index) => {
    const learned = buffSkills[index];
    assignSkill(slot, learned?.skillId ?? null, learned?.level ?? 0, null);
    updateCooldown(slot, learned ? (hero.buffCooldownSeconds[index] ?? 0) : 0);
    slot.activeSeconds = learned
      ? Math.ceil(hero.buffRemainingSeconds[index] ?? 0)
      : 0;
  });
}

function bossSlot(world: Readonly<WorldSnapshot>): number {
  const { enemies } = world;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if ((enemies.flags[slot]! & ENTITY_FLAGS.boss) !== 0) return slot;
  }
  return -1;
}

function sumBossBodies(
  boss: BossVm,
  world: Readonly<WorldSnapshot>,
  kindIndex: number,
  bodyCount: number,
): number {
  const { enemies } = world;
  let total = 0;
  let lowest = 1;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (enemies.kindIndex[slot] !== kindIndex) continue;
    total += enemies.hpRatio[slot]!;
    lowest = Math.min(lowest, enemies.hpRatio[slot]!);
  }
  boss.hpRatio = total / bodyCount;
  return lowest;
}

function updateBoss(boss: BossVm, world: Readonly<WorldSnapshot>): void {
  const slot = bossSlot(world);
  boss.visible = slot >= 0;
  if (slot < 0) return;
  const kindIndex = world.enemies.kindIndex[slot]!;
  const kindId = world.hostileKinds[kindIndex];
  const spec = ALL_BOSSES.find((entry) => entry.id === kindId);
  const phaseRatio = sumBossBodies(
    boss,
    world,
    kindIndex,
    spec?.bodyCount ?? 1,
  );
  const thresholds = spec?.phaseThresholds ?? [];
  const phaseIndex = thresholds.filter((limit) => phaseRatio <= limit).length;
  boss.name = spec?.name ?? "Trùm";
  boss.phaseName = spec?.phases[phaseIndex]?.name ?? "";
  boss.phase = phaseIndex + 1;
  boss.phaseCount = thresholds.length + 1;
  boss.thresholds = thresholds;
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
  vm.waveRatio = isBetweenWaves(run)
    ? 1
    : Math.min(1, Math.max(0, 1 - world.remainingHpRatio));
  vm.gold = Math.floor(run.goldHeld);
  vm.autoAim = source.autoAim;
  vm.showPerf = source.showPerf;
  vm.fps = source.fps;
  vm.drawCalls = source.drawCalls;
  updateBoss(vm.boss, world);
  updateSkills(vm, source);
  updateCooldown(vm.dash, world.hero.dashCooldownSeconds);
}
