import type { BuffSkillId } from "../../contracts/skills.ts";
import type {
  ActiveSkillDefinition,
  BuffSkillDefinition,
  HitSource,
} from "../definitions.ts";
import type { SkillSlot } from "../skillSlot.ts";

export interface HitAdjustment {
  damageMultiplier: number;
  armorPenBonus: number;
}

export interface LegendaryHooks {
  readonly damagePctBonus: number;
  readonly attackSpeedMultiplier: number;
  readonly damageTakenMultiplier: number;
  readonly lifeStealBonus: number;
  readonly bloodShield: number;
  dashCooldownSeconds(baseSeconds: number): number;
  buffCooldownSeconds(baseSeconds: number): number;
  update(): void;
  castRangeScale(): number;
  priorityTarget(range: number): number;
  beginCast(slot: SkillSlot<ActiveSkillDefinition>): void;
  beginBuffCast(slot: SkillSlot<BuffSkillDefinition>): void;
  onBuffStarted(buffId: BuffSkillId, buffIndex: number): void;
  beforeHit(slot: number): Readonly<HitAdjustment>;
  afterHit(
    slot: number,
    source: HitSource,
    amount: number,
    falloff: number,
    critical: boolean,
  ): void;
  onLifeSteal(heal: number): void;
  settleLifeSteal(heal: number, missingHp: number): void;
  onKill(slot: number, amount: number, source: HitSource): void;
  noteImpact(x: number, z: number, source: HitSource): void;
  onHeroDamaged(hpLost: number, shieldBroken: boolean): void;
  onDashStart(): void;
  onDashEnd(): void;
  onSkillBarChanged(): void;
  onHostileProjectileTouch(): void;
  watchTelegraphs(): void;
  flush(): void;
}
