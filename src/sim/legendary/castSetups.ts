import { ENTITY_FLAGS } from "../../contracts/snapshot.ts";
import { LEGENDARY_SPECS_BY_ID } from "../../data/gear/legendaries.ts";
import type { ActiveSkillDefinition, HitSource } from "../definitions.ts";
import type { SkillSlot } from "../skillSlot.ts";
import type { SimRuntime } from "../state.ts";
import { announceLegendary } from "./announce.ts";
import { CAST_FLAGS, type CastLedger } from "./casts.ts";
import type { ReactionQueue } from "./reactions.ts";
import { hasAny } from "./tags.ts";

const CLOCK_EPSILON = 1e-6;
const PRIORITY_FLAGS = ENTITY_FLAGS.elite | ENTITY_FLAGS.boss;
const muLong = LEGENDARY_SPECS_BY_ID.muLongHac;
const voAnh = LEGENDARY_SPECS_BY_ID.voAnhQuan;

export class CastSetups {
  private readonly hasMuLong: boolean;
  private readonly hasVoAnh: boolean;
  private rangeSeconds = 0;
  private stillSeconds = 0;
  private voAnhCooldown = 0;

  constructor(
    private readonly rt: SimRuntime,
    private readonly casts: CastLedger,
    private readonly queue: ReactionQueue,
  ) {
    this.hasMuLong = rt.legendaryEffectIds.includes("muLongHac");
    this.hasVoAnh = rt.legendaryEffectIds.includes("voAnhQuan");
  }

  tick(moved: boolean): void {
    const { dt } = this.rt;
    this.rangeSeconds = Math.max(0, this.rangeSeconds - dt);
    this.voAnhCooldown = Math.max(0, this.voAnhCooldown - dt);
    this.stillSeconds = moved ? 0 : this.stillSeconds + dt;
  }

  private get rangeArmed(): boolean {
    return this.rangeSeconds > CLOCK_EPSILON;
  }

  private get stillArmed(): boolean {
    return (
      this.hasVoAnh &&
      this.voAnhCooldown <= CLOCK_EPSILON &&
      this.stillSeconds > voAnh.params.stillSeconds + CLOCK_EPSILON
    );
  }

  armRange(): void {
    if (this.hasMuLong) this.rangeSeconds = muLong.params.windowSeconds;
  }

  rangeScale(): number {
    return this.rangeArmed ? 1 + muLong.params.rangePct : 1;
  }

  priorityTarget(range: number): number {
    if (!this.rangeArmed) return -1;
    const { enemies, snapshot } = this.rt;
    const { x, z, radius } = enemies.buffer;
    let best = -1;
    let bestDistance = Infinity;
    for (let slot = 0; slot < enemies.count; slot += 1) {
      if (enemies.hp[slot]! <= 0) continue;
      if ((enemies.baseFlags[slot]! & PRIORITY_FLAGS) === 0) continue;
      const distance =
        (x[slot]! - snapshot.hero.x) ** 2 + (z[slot]! - snapshot.hero.z) ** 2;
      if (distance > (range + radius[slot]!) ** 2) continue;
      if (distance >= bestDistance) continue;
      best = slot;
      bestDistance = distance;
    }
    return best;
  }

  beginCast(slot: SkillSlot<ActiveSkillDefinition>): void {
    const tags = slot.definition.formFor?.(slot).tags ?? slot.tags;
    const { x, z } = this.rt.snapshot.hero;
    slot.rangeScale = this.rangeScale();
    if (this.rangeArmed) announceLegendary(this.rt, "muLongHac", x, z);
    this.rangeSeconds = 0;
    if (tags.includes("dash")) this.armRange();
    if (!this.stillArmed) return;
    if (!hasAny(tags, voAnh.triggerTags)) return;
    this.casts.add(slot.castId, CAST_FLAGS.voAnh);
    this.voAnhCooldown = voAnh.cooldownSeconds;
  }

  noteImpact(x: number, z: number, source: HitSource): void {
    const cast = this.rt.activeCast;
    if (!this.casts.has(cast, CAST_FLAGS.voAnh)) return;
    if (source.aoeRadius === null) return;
    this.casts.remove(cast, CAST_FLAGS.voAnh);
    this.queue.strike(
      x,
      z,
      source.aoeRadius,
      source,
      source.damage * voAnh.params.damagePct,
    );
    announceLegendary(this.rt, "voAnhQuan", x, z);
  }
}
