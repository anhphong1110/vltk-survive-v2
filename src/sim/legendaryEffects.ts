import type { LegendaryEffectId } from "../contracts/gear.ts";
import type { BuffSkillId } from "../contracts/skills.ts";
import {
  manualEffects,
  relicEffects,
  runModifierTotals,
} from "../data/gear/aggregate.ts";
import { LEGENDARY_SPECS_BY_ID } from "../data/gear/legendaries.ts";
import type { RunModifier } from "../data/schema.ts";
import type {
  ActiveSkillDefinition,
  BuffSkillDefinition,
  HitSource,
} from "./definitions.ts";
import { announceLegendary } from "./legendary/announce.ts";
import { BloodShield } from "./legendary/bloodShield.ts";
import { CastLedger, NO_CAST, REACTIVE_CAST } from "./legendary/casts.ts";
import { CastSetups } from "./legendary/castSetups.ts";
import { CounterNova } from "./legendary/counterNova.ts";
import { DangerDodge } from "./legendary/dodge.ts";
import { EchoCaster } from "./legendary/echo.ts";
import { GearTriggers } from "./legendary/gearTriggers.ts";
import { HitEffects } from "./legendary/hitEffects.ts";
import type { HitAdjustment, LegendaryHooks } from "./legendary/hooks.ts";
import { ReactionQueue } from "./legendary/reactions.ts";
import { FrostTrail } from "./legendary/trail.ts";
import type { SkillSlot } from "./skillSlot.ts";
import type { SimRuntime } from "./state.ts";

const specs = LEGENDARY_SPECS_BY_ID;

export class LegendaryEffects implements LegendaryHooks {
  private readonly casts = new CastLedger();
  private readonly queue: ReactionQueue;
  private readonly hits: HitEffects;
  private readonly setups: CastSetups;
  private readonly triggers: GearTriggers;
  private readonly counter: CounterNova | null;
  private readonly blood: BloodShield | null;
  private readonly dodge: DangerDodge | null;
  private readonly trail: FrostTrail | null;
  private readonly echo: EchoCaster | null;
  private readonly runModifiers: Readonly<Record<RunModifier, number>>;

  constructor(private readonly rt: SimRuntime) {
    const has = (id: LegendaryEffectId) => rt.legendaryEffectIds.includes(id);
    this.queue = new ReactionQueue(rt);
    this.hits = new HitEffects(rt, this.casts, this.queue);
    this.setups = new CastSetups(rt, this.casts, this.queue);
    this.triggers = new GearTriggers(rt, this.queue);
    this.counter = has("giapVayDong")
      ? new CounterNova(
          rt,
          this.queue,
          specs.giapVayDong.params,
          specs.giapVayDong.cooldownSeconds,
        )
      : null;
    this.blood = has("huyetTamY")
      ? new BloodShield(rt, specs.huyetTamY.params)
      : null;
    this.dodge = has("ungCuoiGio")
      ? new DangerDodge(
          rt,
          specs.ungCuoiGio.params,
          specs.ungCuoiGio.cooldownSeconds,
        )
      : null;
    this.trail = has("hanBangLy")
      ? new FrostTrail(rt, specs.hanBangLy.params)
      : null;
    this.echo = has("ngocBoiSongNgu")
      ? new EchoCaster(rt, specs.ngocBoiSongNgu.params)
      : null;
    this.runModifiers = runModifierTotals([
      ...manualEffects(rt.manualIds),
      ...relicEffects(rt.relicId),
    ]);
  }

  get damageMultiplier(): number {
    return this.triggers.multiplier("damagePct");
  }

  get attackSpeedMultiplier(): number {
    return (
      this.triggers.multiplier("attackSpeedPct") *
      (this.dodge?.attackSpeedMultiplier ?? 1)
    );
  }

  get damageTakenMultiplier(): number {
    return 1 + this.runModifiers.damageTakenPct;
  }

  get lifeStealBonus(): number {
    return this.blood === null ? 0 : specs.huyetTamY.params.lifeStealPct;
  }

  get bloodShield(): number {
    return this.blood?.amount ?? 0;
  }

  dashCooldownSeconds(baseSeconds: number): number {
    return baseSeconds * (1 + this.runModifiers.dashCooldownPct);
  }

  buffCooldownSeconds(baseSeconds: number): number {
    return baseSeconds * (1 + this.runModifiers.buffCooldownPct);
  }

  update(): void {
    const { hero } = this.rt.snapshot;
    const moved = hero.x !== hero.previousX || hero.z !== hero.previousZ;
    this.triggers.tick();
    this.counter?.tick();
    this.blood?.tick();
    this.dodge?.tick();
    this.setups.tick(moved);
    this.trail?.update(moved);
    this.hits.tick();
    this.echo?.advance();
  }

  castRangeScale(): number {
    return this.setups.rangeScale();
  }

  priorityTarget(range: number): number {
    return this.setups.priorityTarget(range);
  }

  beginCast(slot: SkillSlot<ActiveSkillDefinition>): void {
    slot.castId = this.casts.open();
    this.hits.beginCast(slot);
    this.setups.beginCast(slot);
  }

  beginBuffCast(slot: SkillSlot<BuffSkillDefinition>): void {
    slot.castId = this.casts.open();
  }

  onBuffStarted(_buffId: BuffSkillId, buffIndex: number): void {
    this.triggers.fire("buffCast");
    this.echo?.start(buffIndex);
  }

  beforeHit(slot: number): Readonly<HitAdjustment> {
    return this.hits.beforeHit(slot);
  }

  afterHit(
    slot: number,
    source: HitSource,
    amount: number,
    falloff: number,
    critical: boolean,
  ): void {
    this.hits.afterHit(slot, source, amount, falloff, critical);
    if (this.rt.activeCast !== REACTIVE_CAST) {
      this.triggers.onHit(slot, source);
    }
  }

  onLifeSteal(heal: number): void {
    if (this.rt.activeCast === REACTIVE_CAST) this.blood?.excludeHeal(heal);
  }

  settleLifeSteal(heal: number, missingHp: number): void {
    this.blood?.settle(heal, missingHp);
  }

  onKill(slot: number, amount: number, source: HitSource): void {
    if (this.trail === null || this.rt.activeCast === REACTIVE_CAST) return;
    if (this.rt.enemies.trailSlowSeconds[slot]! <= 0) return;
    const { burstRadius, burstDamagePct } = specs.hanBangLy.params;
    const { x, z } = this.rt.enemies.buffer;
    this.queue.burst(
      x[slot]!,
      z[slot]!,
      burstRadius,
      source,
      amount * burstDamagePct,
    );
    announceLegendary(this.rt, "hanBangLy", x[slot]!, z[slot]!);
  }

  noteImpact(x: number, z: number, source: HitSource): void {
    this.setups.noteImpact(x, z, source);
  }

  onHeroDamaged(hpLost: number, shieldBroken: boolean): void {
    this.blood?.clampToShield();
    this.counter?.onHeroDamaged(hpLost, shieldBroken);
    if (shieldBroken) this.triggers.onShieldBreak();
  }

  onDashStart(): void {
    this.setups.armRange();
    this.dodge?.onDashStart();
    this.triggers.fire("dash");
  }

  onHostileProjectileTouch(): void {
    this.dodge?.onProjectileTouch();
  }

  watchTelegraphs(): void {
    this.dodge?.watchTelegraphs();
  }

  flush(): void {
    this.rt.activeCast = REACTIVE_CAST;
    this.queue.flush();
    this.rt.activeCast = NO_CAST;
  }
}
