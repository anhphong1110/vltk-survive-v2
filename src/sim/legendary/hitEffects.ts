import type { LegendaryEffectId } from "../../contracts/gear.ts";
import type { SkillTag } from "../../contracts/skills.ts";
import { LEGENDARY_SPECS_BY_ID } from "../../data/gear/legendaries.ts";
import { healHero } from "../combat/heroDamage.ts";
import type { ActiveSkillDefinition, HitSource } from "../definitions.ts";
import { BOSS_CROWD_CONTROL_MULTIPLIER, isBoss } from "../skills/hits.ts";
import type { SkillSlot } from "../skillSlot.ts";
import type { SimRuntime } from "../state.ts";
import { announceLegendary } from "./announce.ts";
import { CAST_FLAGS, REACTIVE_CAST, type CastLedger } from "./casts.ts";
import { applyDot, tickDot } from "./dot.ts";
import type { HitAdjustment } from "./hooks.ts";
import type { ReactionQueue } from "./reactions.ts";

const canLong = LEGENDARY_SPECS_BY_ID.canLongVan;
const doanHon = LEGENDARY_SPECS_BY_ID.doanHonDao;
const amDuong = LEGENDARY_SPECS_BY_ID.amDuongBoi;

const BLEED = {
  seconds: doanHon.params.bleedSeconds,
  tickSeconds: doanHon.params.bleedTickSeconds,
  damagePct: doanHon.params.bleedDamagePct,
};
const BURN = {
  seconds: amDuong.params.hoaBurnSeconds,
  tickSeconds: amDuong.params.hoaBurnTickSeconds,
  damagePct: amDuong.params.hoaBurnDamagePct,
};

function hasAny(
  tags: readonly SkillTag[],
  wanted: readonly SkillTag[],
): boolean {
  for (let index = 0; index < wanted.length; index += 1) {
    if (tags.includes(wanted[index]!)) return true;
  }
  return false;
}

export class HitEffects {
  private charged = false;
  private canLongCooldown = 0;
  private amDuongCooldown = 0;
  private lastTargetElement = -1;
  private lastPrimary: SkillTag | null = null;
  private elementPending = false;
  private readonly equipped: Partial<Record<LegendaryEffectId, boolean>> = {};
  private readonly adjustment: HitAdjustment = {
    damageMultiplier: 1,
    armorPenBonus: 0,
  };

  constructor(
    private readonly rt: SimRuntime,
    private readonly casts: CastLedger,
    private readonly queue: ReactionQueue,
  ) {
    for (const id of rt.legendaryEffectIds) this.equipped[id] = true;
  }

  tick(): void {
    const { dt, enemies } = this.rt;
    this.canLongCooldown = Math.max(0, this.canLongCooldown - dt);
    this.amDuongCooldown = Math.max(0, this.amDuongCooldown - dt);
    tickDot(this.rt, enemies.bleed, BLEED.tickSeconds);
    tickDot(this.rt, enemies.burn, BURN.tickSeconds);
  }

  beginCast(slot: SkillSlot<ActiveSkillDefinition>): void {
    const form = slot.definition.formFor?.(slot);
    const tags = form?.tags ?? slot.tags;
    if (this.charged && hasAny(tags, doanHon.triggerTags)) {
      this.charged = false;
      this.casts.add(slot.castId, CAST_FLAGS.doanHon);
      const { x, z } = this.rt.snapshot.hero;
      announceLegendary(this.rt, "doanHonDao", x, z);
    }
    const primary = form?.delivery.kind ?? tags[0] ?? null;
    if (this.lastPrimary !== null && primary !== this.lastPrimary) {
      this.casts.add(slot.castId, CAST_FLAGS.alternated);
    }
    this.lastPrimary = primary;
  }

  beforeHit(slot: number): Readonly<HitAdjustment> {
    const { adjustment, rt } = this;
    adjustment.damageMultiplier = 1;
    adjustment.armorPenBonus = 0;
    this.elementPending = false;
    const cast = rt.activeCast;
    if (cast === REACTIVE_CAST) return adjustment;
    if (this.casts.has(cast, CAST_FLAGS.doanHon)) {
      adjustment.armorPenBonus = doanHon.params.armorPenBonus;
    }
    if (this.alternates(slot, cast)) {
      this.elementPending = true;
      this.amDuongCooldown = amDuong.cooldownSeconds;
      adjustment.damageMultiplier = 1 + amDuong.params.damagePct;
      if (rt.modifiers.weaponElement === "kim") {
        adjustment.armorPenBonus += amDuong.params.kimArmorPenBonus;
      }
      const { x, z } = rt.enemies.buffer;
      announceLegendary(rt, "amDuongBoi", x[slot]!, z[slot]!);
    }
    return adjustment;
  }

  private alternates(slot: number, cast: number): boolean {
    if (!this.equipped.amDuongBoi || this.amDuongCooldown > 1e-6) return false;
    if (this.casts.has(cast, CAST_FLAGS.alternated)) return true;
    const element = this.rt.enemies.buffer.elementIndex[slot]!;
    return this.lastTargetElement >= 0 && element !== this.lastTargetElement;
  }

  afterHit(
    slot: number,
    source: HitSource,
    amount: number,
    falloff: number,
    critical: boolean,
  ): void {
    const cast = this.rt.activeCast;
    if (cast === REACTIVE_CAST) return;
    if (critical && this.equipped.doanHonDao) this.charged = true;
    if (this.casts.has(cast, CAST_FLAGS.doanHon)) {
      this.afflictDot("bleed", slot, source, amount);
    }
    this.lastTargetElement = this.rt.enemies.buffer.elementIndex[slot]!;
    if (this.elementPending) this.applyWeaponElement(slot, source, amount);
    this.elementPending = false;
    this.echoHit(slot, source, falloff, cast);
  }

  private afflictDot(
    kind: "bleed" | "burn",
    slot: number,
    source: HitSource,
    amount: number,
  ): void {
    const { enemies } = this.rt;
    applyDot(
      this.rt,
      enemies[kind],
      slot,
      kind === "bleed" ? BLEED : BURN,
      amount,
      this.rt.skillIndexOf(source.skillId),
      source.element,
    );
  }

  private echoHit(
    slot: number,
    source: HitSource,
    falloff: number,
    cast: number,
  ): void {
    if (!this.equipped.canLongVan || this.canLongCooldown > 1e-6) return;
    if (this.casts.has(cast, CAST_FLAGS.canLongUsed)) return;
    if (!hasAny(source.tags, canLong.triggerTags)) return;
    this.casts.add(cast, CAST_FLAGS.canLongUsed);
    this.canLongCooldown = canLong.cooldownSeconds;
    const damage = source.damage * canLong.params.damagePct;
    for (let hit = 0; hit < canLong.params.extraHits; hit += 1) {
      this.queue.hit(slot, source, damage, falloff);
    }
    const { x, z } = this.rt.enemies.buffer;
    announceLegendary(this.rt, "canLongVan", x[slot]!, z[slot]!);
  }

  private applyWeaponElement(
    slot: number,
    source: HitSource,
    amount: number,
  ): void {
    const { rt } = this;
    const { params } = amDuong;
    const element = rt.modifiers.weaponElement;
    const scale = isBoss(rt, slot) ? BOSS_CROWD_CONTROL_MULTIPLIER : 1;
    if (element === "moc") {
      healHero(rt, rt.snapshot.hero.maxHp * params.mocHealMaxHpPct);
    } else if (element === "thuy") {
      const active = rt.enemies.slowSeconds[slot]! > 0;
      const factor = active
        ? Math.min(rt.enemies.slowFactor[slot]!, params.thuySpeedMultiplier)
        : params.thuySpeedMultiplier;
      rt.slowEnemy(slot, factor, params.thuySlowSeconds * scale);
    } else if (element === "hoa") {
      this.afflictDot("burn", slot, source, amount);
    } else if (element === "tho") {
      rt.stunEnemy(slot, params.thoStunSeconds * scale);
    }
  }
}
