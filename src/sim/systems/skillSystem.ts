import {
  MAX_ACTIVE_SKILL_SLOTS,
  MAX_BUFF_SKILL_SLOTS,
  SKILL_PHASES,
  type LearnedActiveSkill,
  type LearnedBuffSkill,
} from "../../contracts/skills.ts";
import type { HeroBuildState } from "../../contracts/hero.ts";
import type { SimInput } from "../../contracts/sim.ts";
import { starterFloorMultiplier } from "../../rules/skillTree.ts";
import type {
  ActiveSkillDefinition,
  BuffSkillDefinition,
  SkillDefinition,
} from "../definitions.ts";
import type { SkillRegistry } from "../registries.ts";
import { resolveSkillParams, type TagParamEffect } from "../loadout.ts";
import { assistTarget } from "../skills/aimAssist.ts";
import { activateCast, announceCast } from "../skills/castAnnouncement.ts";
import { resetBuffModifiers } from "../skills/wards.ts";
import { IDLE_PHASE, SkillSlot, type SkillBar } from "../skillSlot.ts";
import type { SimRuntime } from "../state.ts";

const PHASE_EPSILON = 1e-9;

function slotFor<Definition extends SkillDefinition>(
  previous: readonly SkillSlot<Definition>[],
  definition: SkillDefinition,
  kind: Definition["kind"],
  level: number,
): SkillSlot<Definition> {
  if (definition.kind !== kind) {
    throw new Error(`Skill ${definition.id} is not an ${kind} skill`);
  }
  const slot =
    previous.find((candidate) => candidate.skillId === definition.id) ??
    new SkillSlot(definition as Definition);
  slot.level = level;
  slot.refreshPower();
  return slot;
}

export function buildSkillBar(
  registry: SkillRegistry,
  hero: HeroBuildState,
  tagParams: readonly TagParamEffect[],
  previous: SkillBar = { active: [], buffs: [] },
): SkillBar {
  const active = hero.activeSkills
    .slice(0, MAX_ACTIVE_SKILL_SLOTS)
    .map((learned: LearnedActiveSkill) => {
      const slot = slotFor<ActiveSkillDefinition>(
        previous.active,
        registry.get(learned.skillId),
        "active",
        learned.level,
      );
      slot.variantId = learned.variantId;
      slot.powerScale = starterFloorMultiplier(hero, learned.skillId);
      slot.refreshPower();
      resolveSkillParams(slot, tagParams);
      return slot;
    });
  const buffs = hero.buffSkills
    .slice(0, MAX_BUFF_SKILL_SLOTS)
    .map((learned: LearnedBuffSkill) =>
      slotFor<BuffSkillDefinition>(
        previous.buffs,
        registry.get(learned.skillId),
        "buff",
        learned.level,
      ),
    );
  return { active, buffs };
}

function lockOn(
  rt: SimRuntime,
  slot: SkillSlot<ActiveSkillDefinition>,
  target: number,
): void {
  const { hero } = rt.snapshot;
  const { x, z } = rt.enemies.buffer;
  slot.facingRadians = Math.atan2(z[target]! - hero.z, x[target]! - hero.x);
  slot.targetX = x[target]!;
  slot.targetZ = z[target]!;
}
function aimCast(
  rt: SimRuntime,
  slot: SkillSlot<ActiveSkillDefinition>,
  target: number,
  range: number,
  input: Readonly<SimInput>,
): void {
  const { hero } = rt.snapshot;
  const { aimX, aimZ } = input;
  slot.manualAim = !input.autoAim && (aimX !== 0 || aimZ !== 0);
  if (!slot.manualAim) return lockOn(rt, slot, target);
  const assisted = input.aimAssist
    ? assistTarget(rt.enemies, hero.x, hero.z, aimX, aimZ, range)
    : -1;
  if (assisted >= 0) {
    slot.manualAim = false;
    return lockOn(rt, slot, assisted);
  }
  const { x, z } = rt.enemies.buffer;
  const reach = Math.min(
    slot.definition.range * slot.rangeScale,
    Math.hypot(x[target]! - hero.x, z[target]! - hero.z),
  );
  slot.facingRadians = Math.atan2(aimZ, aimX);
  slot.targetX = hero.x + Math.cos(slot.facingRadians) * reach;
  slot.targetZ = hero.z + Math.sin(slot.facingRadians) * reach;
}

function tryBeginCast(
  rt: SimRuntime,
  slot: SkillSlot<ActiveSkillDefinition>,
  input: Readonly<SimInput>,
): void {
  const { hero } = rt.snapshot;
  const { definition, params } = slot;
  const range =
    definition.range * (rt.legendary.castRangeScale() + params.rangePct);
  const preferred = rt.legendary.priorityTarget(range);
  const target =
    preferred >= 0 ? preferred : rt.nearestEnemy(hero.x, hero.z, range);
  if (target < 0) return;
  rt.legendary.beginCast(slot);
  slot.rangeScale += params.rangePct;
  slot.radiusScale = 1 + rt.loadout.radiusPct + params.radiusPct;
  aimCast(rt, slot, target, range, input);
  slot.refreshPower();
  slot.phase = 0;
  slot.phaseSeconds = 0;
  slot.cooldownSeconds =
    (definition.cooldownSeconds * (1 + params.cooldownPct)) / rt.attackSpeed();
  hero.facingRadians = slot.facingRadians;
  announceCast(rt, slot, "windup");
}

function enterNextPhase(
  rt: SimRuntime,
  slot: SkillSlot<ActiveSkillDefinition>,
): void {
  slot.phase =
    slot.phase >= SKILL_PHASES.length - 1 ? IDLE_PHASE : slot.phase + 1;
  if (slot.phase === IDLE_PHASE) return;
  const announcement = announceCast(rt, slot, SKILL_PHASES[slot.phase]!);
  if (SKILL_PHASES[slot.phase] === "active") {
    rt.activeCast = slot.castId;
    activateCast(rt, slot, announcement);
    rt.activeCast = 0;
  }
}

function advanceCast(
  rt: SimRuntime,
  slot: SkillSlot<ActiveSkillDefinition>,
): void {
  const { phases } = slot.definition;
  slot.phaseSeconds += rt.dt * rt.attackSpeed();
  while (slot.phase !== IDLE_PHASE) {
    const duration = phases[SKILL_PHASES[slot.phase]!];
    if (slot.phaseSeconds + PHASE_EPSILON < duration) break;
    slot.phaseSeconds -= duration;
    enterNextPhase(rt, slot);
  }
  if (slot.phase !== IDLE_PHASE && SKILL_PHASES[slot.phase] === "active") {
    rt.activeCast = slot.castId;
    slot.definition.onActiveTick?.(rt, slot);
    rt.activeCast = 0;
  }
}

function holdManualAim(
  slot: SkillSlot<ActiveSkillDefinition>,
  { autoAim, aimX, aimZ }: Readonly<SimInput>,
): void {
  if (!slot.manualAim || autoAim || (aimX === 0 && aimZ === 0)) return;
  if (isConeReleased(slot)) return;
  slot.facingRadians = Math.atan2(aimZ, aimX);
}

function isConeReleased(slot: SkillSlot<ActiveSkillDefinition>): boolean {
  return (
    SKILL_PHASES[slot.phase] !== "windup" &&
    slot.definition.formFor?.(slot).delivery.kind === "cone"
  );
}

export function updateActiveSkills(
  rt: SimRuntime,
  input: Readonly<SimInput>,
): void {
  const { active } = rt.skillBar;
  for (let index = 0; index < active.length; index += 1) {
    const slot = active[index]!;
    slot.cooldownSeconds = Math.max(0, slot.cooldownSeconds - rt.dt);
    if (slot.phase !== IDLE_PHASE) {
      holdManualAim(slot, input);
      advanceCast(rt, slot);
    } else if (slot.cooldownSeconds <= 0) {
      tryBeginCast(rt, slot, input);
    }
  }
}

function tickBuff(rt: SimRuntime, slot: SkillSlot<BuffSkillDefinition>): void {
  slot.cooldownSeconds = Math.max(0, slot.cooldownSeconds - rt.dt);
  if (slot.remainingSeconds <= 0) return;
  slot.remainingSeconds = Math.max(0, slot.remainingSeconds - rt.dt);
  rt.activeCast = slot.castId;
  slot.definition.onTick?.(rt, slot);
  rt.activeCast = 0;
  if (slot.remainingSeconds > 0) return;
  rt.events.emit("buffEnded").skillId = slot.definition.id;
  slot.definition.onEnd?.(rt, slot);
}

function startBuff(
  rt: SimRuntime,
  slot: SkillSlot<BuffSkillDefinition>,
  index: number,
): void {
  if (slot.cooldownSeconds > 0 || slot.remainingSeconds > 0) return;
  slot.refreshPower();
  slot.radiusScale = 1 + rt.loadout.radiusPct;
  slot.targetX = rt.snapshot.hero.x;
  slot.targetZ = rt.snapshot.hero.z;
  slot.facingRadians = rt.snapshot.hero.facingRadians;
  slot.remainingSeconds = slot.definition.durationSeconds;
  slot.cooldownSeconds = rt.legendary.buffCooldownSeconds(
    slot.definition.cooldownSeconds,
  );
  const started = rt.events.emit("buffStarted");
  started.skillId = slot.definition.id;
  started.radiusScale = slot.radiusScale;
  rt.legendary.beginBuffCast(slot);
  rt.activeCast = slot.castId;
  slot.definition.onStart?.(rt, slot);
  rt.activeCast = 0;
  rt.legendary.onBuffStarted(slot.definition.id, index);
}

function applyBuffModifiers(rt: SimRuntime): void {
  const modifiers = rt.buffModifiers;
  resetBuffModifiers(modifiers);
  const { buffs } = rt.skillBar;
  for (let index = 0; index < buffs.length; index += 1) {
    const slot = buffs[index]!;
    if (slot.remainingSeconds > 0) slot.definition.apply?.(modifiers, slot);
  }
}

export function updateBuffs(rt: SimRuntime, input: Readonly<SimInput>): void {
  const { buffs } = rt.skillBar;
  for (let index = 0; index < buffs.length; index += 1) {
    const slot = buffs[index]!;
    tickBuff(rt, slot);
    if (index === 0 ? input.buffSlot0 : input.buffSlot1) {
      startBuff(rt, slot, index);
    }
  }
  applyBuffModifiers(rt);
}

export function writeSkillSnapshot(rt: SimRuntime): void {
  const { hero } = rt.snapshot;
  const { active, buffs } = rt.skillBar;
  for (let index = 0; index < MAX_ACTIVE_SKILL_SLOTS; index += 1) {
    const slot = active[index];
    hero.skillCooldownSeconds[index] = slot?.cooldownSeconds ?? 0;
    hero.skillPhaseIndex[index] = slot?.phase ?? IDLE_PHASE;
  }
  for (let index = 0; index < MAX_BUFF_SKILL_SLOTS; index += 1) {
    const slot = buffs[index];
    hero.buffCooldownSeconds[index] = slot?.cooldownSeconds ?? 0;
    hero.buffRemainingSeconds[index] = slot?.remainingSeconds ?? 0;
  }
}
