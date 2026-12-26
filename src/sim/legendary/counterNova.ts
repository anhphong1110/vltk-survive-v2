import type { SkillTag } from "../../contracts/skills.ts";
import type { LegendarySpecOf } from "../../data/gear/index.ts";
import type { ActiveSkillDefinition, HitSource } from "../definitions.ts";
import type { SkillSlot } from "../skillSlot.ts";
import type { SimRuntime, Writable } from "../state.ts";
import { announceLegendary } from "./announce.ts";
import type { ReactionQueue } from "./reactions.ts";

const NOVA_TAGS: readonly SkillTag[] = ["nova", "aoe"];

function slotDamage(slot: SkillSlot<ActiveSkillDefinition>): number {
  const { baseDamage, damagePerLevel, formFor } = slot.definition;
  const base = baseDamage + damagePerLevel * (slot.level - 1);
  return base * (formFor?.(slot).damageMultiplier ?? 1);
}

export class CounterNova {
  private cooldownSeconds = 0;
  private readonly lossByTick: Float64Array;
  private readonly lossTick: Int32Array;
  private readonly source: Writable<HitSource> = {
    skillId: "lienLoi",
    element: "kim",
    tags: NOVA_TAGS,
    damage: 0,
    aoeRadius: null,
  };

  constructor(
    private readonly rt: SimRuntime,
    private readonly queue: ReactionQueue,
    private readonly params: LegendarySpecOf<"giapVayDong">["params"],
    private readonly effectCooldownSeconds: number,
  ) {
    const windowTicks = Math.round(params.windowSeconds / rt.dt);
    this.lossByTick = new Float64Array(windowTicks);
    this.lossTick = new Int32Array(windowTicks).fill(-windowTicks);
  }

  tick(): void {
    this.cooldownSeconds = Math.max(0, this.cooldownSeconds - this.rt.dt);
  }

  onHeroDamaged(hpLost: number, shieldBroken: boolean): void {
    const recent = this.recordLoss(hpLost);
    const burst = recent > this.rt.snapshot.hero.maxHp * this.params.hpLossPct;
    if (this.cooldownSeconds > 1e-6 || !(shieldBroken || burst)) return;
    this.cooldownSeconds = this.effectCooldownSeconds;
    this.lossByTick.fill(0);
    this.refundDefense();
    this.release();
  }

  private recordLoss(hpLost: number): number {
    const { tick } = this.rt.snapshot;
    const size = this.lossByTick.length;
    const index = tick % size;
    if (this.lossTick[index] !== tick) this.lossByTick[index] = 0;
    this.lossTick[index] = tick;
    this.lossByTick[index] = this.lossByTick[index]! + hpLost;
    let total = 0;
    for (let slot = 0; slot < size; slot += 1) {
      if (tick - this.lossTick[slot]! < size) total += this.lossByTick[slot]!;
    }
    return total;
  }

  private refundDefense(): void {
    const { buffs } = this.rt.skillBar;
    for (let index = 0; index < buffs.length; index += 1) {
      const slot = buffs[index]!;
      if (slot.definition.role !== "defense") continue;
      const refund =
        slot.definition.cooldownSeconds * this.params.buffCooldownRefundPct;
      slot.cooldownSeconds = Math.max(0, slot.cooldownSeconds - refund);
    }
  }

  private release(): void {
    const { active } = this.rt.skillBar;
    let strongest = 0;
    for (let index = 0; index < active.length; index += 1) {
      const slot = active[index]!;
      const damage = slotDamage(slot);
      if (damage <= strongest) continue;
      strongest = damage;
      this.source.skillId = slot.definition.id;
      this.source.element = slot.definition.element;
    }
    if (strongest <= 0) return;
    const { x, z } = this.rt.snapshot.hero;
    this.queue.strike(
      x,
      z,
      this.params.novaRadius,
      this.source,
      strongest * this.params.novaDamagePct,
    );
    announceLegendary(this.rt, "giapVayDong", x, z);
  }
}
