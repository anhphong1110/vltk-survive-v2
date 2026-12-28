import { ELEMENTS, type ElementId } from "../../contracts/elements.ts";
import type { HeroState } from "../../contracts/hero.ts";
import type { SimEvent } from "../../contracts/simEvents.ts";
import type { SkillId, SkillVariantId } from "../../contracts/skills.ts";
import type { WorldSnapshot } from "../../contracts/snapshot.ts";
import type { SettingsSave } from "../../contracts/storage.ts";
import type { RenderEngine } from "../engine.ts";
import { DEFAULT_BURST_MS } from "../instancing/burstBatch.ts";
import { isFlipbookSkill, type FlipbookSkill } from "../vfx/flipbookFrames.ts";
import {
  M30_SWAP_CUE_MS,
  SHIELD_BREAK_PULSE_SU,
  SKILL_VFX_SPECS,
  skillNovaRadiusSu,
  skillRadiusSu,
} from "../vfx/skillVfxCatalog.ts";
import { SKILL_CUES, VFX_CUES } from "../vfx/vfxCues.ts";
import type { VfxCue } from "../vfx/vfxTypes.ts";

const HIT_RADIUS_SU = 26;
const CRIT_RADIUS_SCALE = 1.6;
const KILL_RADIUS_SU = 44;
const HERO_HIT_RADIUS_SU = 40;
const DASH_RADIUS_SU = 32;
const HIT_BURST_MS = 180;
const CRIT_BURST_MS = 260;
const SHATTER_RADIUS_SU = 56;
const SHATTER_MS = 360;
export const MAX_PLAYER_BURST_MS = 380;
const STUN_PULSE_MS = MAX_PLAYER_BURST_MS;
const SWAP_RADIUS_PER_BOSS_RADIUS = 3;
const SWAP_BOSS_ID = "voDienTongSu";
const CHAIN_FLIPBOOK_RADIUS_SU = 40;
export const FOLLOW_UP_DELAY_MS = 70;
const FOLLOW_UP_SKILL: FlipbookSkill = "loiTrong";
const MAIN_BOLTS: Partial<Record<FlipbookSkill, FlipbookSkill>> = {
  lienLoi: "lienLoi",
  loiTrong: "lienLoi",
  thienTeTanLoi: "thienTeTanLoi",
};

type EnemyDamaged = Extract<SimEvent, { type: "enemyDamaged" }>;
type BossPhaseChanged = Extract<SimEvent, { type: "bossPhaseChanged" }>;
type SkillPhaseStarted = Extract<SimEvent, { type: "skillPhaseStarted" }>;

export type HeroBuild = Pick<HeroState, "activeSkills">;

interface BurstProfile {
  readonly combatBursts: boolean;
  readonly radiusScale: number;
  readonly durationScale: number;
}

const BURST_PROFILES: Readonly<
  Record<SettingsSave["graphicsQuality"], BurstProfile>
> = {
  low: { combatBursts: false, radiusScale: 1, durationScale: 1 },
  medium: { combatBursts: true, radiusScale: 1, durationScale: 1 },
  high: { combatBursts: true, radiusScale: 1.25, durationScale: 1.4 },
};

function spawn(
  engine: RenderEngine,
  nowMs: number,
  x: number,
  z: number,
  radius: number,
  element: ElementId,
  durationMs?: number,
  cue?: VfxCue,
  followUid?: number,
): void {
  engine.spawnBurst(
    x,
    z,
    radius,
    ELEMENTS.indexOf(element),
    nowMs,
    durationMs,
    cue,
    followUid,
  );
}

function isChainLightning(event: EnemyDamaged): boolean {
  return (
    event.skillId === "lienLoi" &&
    event.element === SKILL_VFX_SPECS.lienLoi.element
  );
}

function showSkillFlipbook(
  engine: RenderEngine,
  skill: FlipbookSkill,
  x: number,
  z: number,
  radius: number,
  nowMs: number,
): void {
  const bolt = MAIN_BOLTS[skill];
  if (bolt === undefined) {
    engine.spawnFlipbook(skill, x, z, radius, nowMs);
    return;
  }
  engine.spawnFlipbook(bolt, x, z, radius, nowMs);
  engine.spawnFlipbook(
    FOLLOW_UP_SKILL,
    x,
    z,
    radius,
    nowMs,
    FOLLOW_UP_DELAY_MS,
  );
}

function showDamage(
  engine: RenderEngine,
  world: Readonly<WorldSnapshot>,
  event: EnemyDamaged,
  nowMs: number,
  profile: BurstProfile,
): void {
  if (isChainLightning(event)) {
    const { x, z } = world.hero;
    engine.chainHit(event.x, event.z, x, z, world.tick, nowMs);
    showSkillFlipbook(
      engine,
      "lienLoi",
      event.x,
      event.z,
      CHAIN_FLIPBOOK_RADIUS_SU,
      nowMs,
    );
  }
  if (!profile.combatBursts && !event.critical) return;
  const scale = event.critical ? CRIT_RADIUS_SCALE : 1;
  const durationMs = event.critical ? CRIT_BURST_MS : HIT_BURST_MS;
  spawn(
    engine,
    nowMs,
    event.x,
    event.z,
    HIT_RADIUS_SU * scale * profile.radiusScale,
    event.element,
    durationMs * profile.durationScale,
    event.critical ? VFX_CUES.crit : VFX_CUES.hit,
  );
}

function showShieldBreak(
  engine: RenderEngine,
  world: Readonly<WorldSnapshot>,
  nowMs: number,
): void {
  const { x, z } = world.hero;
  spawn(
    engine,
    nowMs,
    x,
    z,
    SHATTER_RADIUS_SU,
    "kim",
    SHATTER_MS,
    VFX_CUES.shatter,
  );
  spawn(
    engine,
    nowMs,
    x,
    z,
    SHIELD_BREAK_PULSE_SU,
    "kim",
    STUN_PULSE_MS,
    VFX_CUES.stunPulse,
  );
}

function showElementSwap(
  engine: RenderEngine,
  world: Readonly<WorldSnapshot>,
  event: BossPhaseChanged,
  nowMs: number,
): void {
  if (event.bossId !== SWAP_BOSS_ID) return;
  const { enemies } = world;
  for (let index = 0; index < enemies.count; index += 1) {
    if (enemies.uid[index] !== event.enemyUid) continue;
    spawn(
      engine,
      nowMs,
      enemies.x[index]!,
      enemies.z[index]!,
      enemies.radius[index]! * SWAP_RADIUS_PER_BOSS_RADIUS,
      event.element,
      M30_SWAP_CUE_MS,
      VFX_CUES.elementSwap,
      event.enemyUid,
    );
    return;
  }
}

function variantOf(
  build: HeroBuild,
  skillId: SkillId,
): SkillVariantId | null {
  for (const learned of build.activeSkills) {
    if (learned.skillId === skillId) return learned.variantId;
  }
  return null;
}

function showSkillArea(
  engine: RenderEngine,
  build: HeroBuild,
  skillId: SkillId,
  x: number,
  z: number,
  nowMs: number,
  radiusScale: number,
): void {
  const radius = skillRadiusSu(skillId, variantOf(build, skillId));
  if (skillId !== "lienLoi" && isFlipbookSkill(skillId)) {
    showSkillFlipbook(
      engine,
      skillId,
      x,
      z,
      (radius ?? CHAIN_FLIPBOOK_RADIUS_SU) * radiusScale,
      nowMs,
    );
  }
  showSkillRing(engine, skillId, x, z, nowMs, radiusScale, radius);
}

function showSkillRing(
  engine: RenderEngine,
  skillId: SkillId,
  x: number,
  z: number,
  nowMs: number,
  radiusScale: number,
  radius: number | undefined,
): void {
  const spec = SKILL_VFX_SPECS[skillId];
  if (spec.kind === "projectile" || spec.kind === "ground") return;
  if (radius === undefined) return;
  spawn(
    engine,
    nowMs,
    x,
    z,
    radius * radiusScale,
    spec.element,
    spec.lifetimeMs,
    SKILL_CUES[skillId],
  );
}

function showSkillCast(
  engine: RenderEngine,
  build: HeroBuild,
  event: SkillPhaseStarted,
  nowMs: number,
): void {
  const { skillId, radiusScale } = event;
  const spec = SKILL_VFX_SPECS[skillId];
  if (event.coneHalfAngleRadians > 0) {
    engine.spawnSector(
      event.x,
      event.z,
      event.range,
      ELEMENTS.indexOf(spec.element),
      nowMs,
      spec.lifetimeMs,
      SKILL_CUES[skillId],
      event.facingRadians,
      event.coneHalfAngleRadians,
    );
    return;
  }
  const aimed = spec.anchor === "target" || spec.kind === "ground";
  const x = aimed ? event.targetX : event.x;
  const z = aimed ? event.targetZ : event.z;
  const nova = skillNovaRadiusSu(skillId, variantOf(build, skillId));
  if (nova !== undefined) {
    showSkillRing(engine, skillId, x, z, nowMs, radiusScale, nova);
  }
  showSkillArea(engine, build, skillId, x, z, nowMs, radiusScale);
}

export function showCombatEffect(
  engine: RenderEngine,
  world: Readonly<WorldSnapshot>,
  build: HeroBuild,
  event: SimEvent,
  nowMs: number,
  quality: SettingsSave["graphicsQuality"] = "medium",
): void {
  const profile = BURST_PROFILES[quality];
  const { hero } = world;
  switch (event.type) {
    case "enemyDamaged":
      showDamage(engine, world, event, nowMs, profile);
      break;
    case "enemyKilled":
      if (!profile.combatBursts) break;
      spawn(
        engine,
        nowMs,
        event.x,
        event.z,
        KILL_RADIUS_SU * profile.radiusScale,
        "kim",
        Math.min(
          DEFAULT_BURST_MS * profile.durationScale,
          MAX_PLAYER_BURST_MS,
        ),
        VFX_CUES.kill,
      );
      break;
    case "heroDamaged":
      spawn(engine, nowMs, hero.x, hero.z, HERO_HIT_RADIUS_SU, "hoa");
      break;
    case "heroDashed":
      spawn(engine, nowMs, event.x, event.z, DASH_RADIUS_SU, "thuy");
      break;
    case "heroShieldBroken":
      showShieldBreak(engine, world, nowMs);
      break;
    case "bossPhaseChanged":
      showElementSwap(engine, world, event, nowMs);
      break;
    case "skillPhaseStarted":
      if (event.phase !== "active") break;
      showSkillCast(engine, build, event, nowMs);
      break;
    case "skillStrikeLanded":
      showSkillArea(
        engine,
        build,
        event.skillId,
        event.x,
        event.z,
        nowMs,
        event.radiusScale,
      );
      break;
    case "buffStarted":
      showSkillArea(
        engine,
        build,
        event.skillId,
        hero.x,
        hero.z,
        nowMs,
        event.radiusScale,
      );
      break;
  }
}
