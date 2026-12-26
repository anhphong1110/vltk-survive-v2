import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";
import { ELEMENTS } from "../../contracts/elements.ts";
import type { SkillId, SkillTag } from "../../contracts/skills.ts";
import { dealDirect, hitEnemy, strikeCircle } from "../combat/strikes.ts";
import type { HitSource } from "../definitions.ts";
import { BOSS_CROWD_CONTROL_MULTIPLIER, isBoss } from "../skills/hits.ts";
import type { SimRuntime, Writable } from "../state.ts";

const CAPACITY = 128;
const RETARGET_RADIUS_SU = 180;
const KINDS = { hit: 0, strike: 1, burst: 2, stun: 3 } as const;
const NO_TAGS: readonly SkillTag[] = [];

export class ReactionQueue {
  private count = 0;
  private readonly kind = new Uint8Array(CAPACITY);
  private readonly x = new Float64Array(CAPACITY);
  private readonly z = new Float64Array(CAPACITY);
  private readonly radius = new Float64Array(CAPACITY);
  private readonly damage = new Float64Array(CAPACITY);
  private readonly falloff = new Float64Array(CAPACITY);
  private readonly seconds = new Float64Array(CAPACITY);
  private readonly targetUid = new Uint32Array(CAPACITY);
  private readonly element = new Uint8Array(CAPACITY);
  private readonly skillId = new Array<SkillId>(CAPACITY).fill("lienLoi");
  private readonly tags = new Array<readonly SkillTag[]>(CAPACITY).fill(
    NO_TAGS,
  );
  private readonly aoeRadius = new Float64Array(CAPACITY);
  private readonly slots = new Uint16Array(MAX_ACTIVE_ENEMIES);
  private readonly source: Writable<HitSource> = {
    skillId: "lienLoi",
    element: "kim",
    tags: NO_TAGS,
    damage: 0,
    aoeRadius: null,
  };

  constructor(private readonly rt: SimRuntime) {}

  get size(): number {
    return this.count;
  }

  hit(
    slot: number,
    source: HitSource,
    damage: number,
    falloff: number,
  ): void {
    const { x, z, uid } = this.rt.enemies.buffer;
    const index = this.push(KINDS.hit, x[slot]!, z[slot]!, 0);
    if (index < 0) return;
    this.copySource(index, source, damage, source.tags);
    this.aoeRadius[index] = source.aoeRadius ?? Number.NaN;
    this.targetUid[index] = uid[slot]!;
    this.falloff[index] = falloff;
  }

  strike(
    x: number,
    z: number,
    radius: number,
    source: HitSource,
    damage: number,
    tags: readonly SkillTag[] = source.tags,
  ): void {
    const index = this.push(KINDS.strike, x, z, radius);
    if (index >= 0) this.copySource(index, source, damage, tags);
  }

  burst(
    x: number,
    z: number,
    radius: number,
    source: HitSource,
    damage: number,
  ): void {
    const index = this.push(KINDS.burst, x, z, radius);
    if (index >= 0) this.copySource(index, source, damage, source.tags);
  }

  stun(x: number, z: number, radius: number, seconds: number): void {
    const index = this.push(KINDS.stun, x, z, radius);
    if (index >= 0) this.seconds[index] = seconds;
  }

  flush(): void {
    for (let index = 0; index < this.count; index += 1) this.resolve(index);
    this.count = 0;
  }

  private push(kind: number, x: number, z: number, radius: number): number {
    if (this.count >= CAPACITY) return -1;
    const index = this.count;
    this.count += 1;
    this.kind[index] = kind;
    this.x[index] = x;
    this.z[index] = z;
    this.radius[index] = radius;
    return index;
  }

  private copySource(
    index: number,
    source: HitSource,
    damage: number,
    tags: readonly SkillTag[],
  ): void {
    this.skillId[index] = source.skillId;
    this.element[index] = ELEMENTS.indexOf(source.element);
    this.tags[index] = tags;
    this.damage[index] = damage;
  }

  private load(index: number): Writable<HitSource> {
    const { source } = this;
    source.skillId = this.skillId[index]!;
    source.element = ELEMENTS[this.element[index]!]!;
    source.tags = this.tags[index]!;
    source.damage = this.damage[index]!;
    return source;
  }

  private resolve(index: number): void {
    const x = this.x[index]!;
    const z = this.z[index]!;
    const radius = this.radius[index]!;
    switch (this.kind[index]) {
      case KINDS.hit:
        this.resolveHit(index);
        return;
      case KINDS.strike: {
        const source = this.load(index);
        source.aoeRadius = radius;
        strikeCircle(this.rt, x, z, radius, source);
        return;
      }
      case KINDS.burst:
        this.resolveBurst(index, x, z, radius);
        return;
      default:
        this.resolveStun(x, z, radius, this.seconds[index]!);
    }
  }

  private resolveHit(index: number): void {
    const { enemies } = this.rt;
    let slot = enemies.slotOfUid(this.targetUid[index]!);
    if (!enemies.isAlive(slot)) {
      slot = this.rt.nearestEnemy(
        this.x[index]!,
        this.z[index]!,
        RETARGET_RADIUS_SU,
      );
    }
    if (slot < 0) return;
    const source = this.load(index);
    const aoe = this.aoeRadius[index]!;
    source.aoeRadius = Number.isNaN(aoe) ? null : aoe;
    hitEnemy(this.rt, slot, source, this.falloff[index]!);
  }

  private resolveBurst(
    index: number,
    x: number,
    z: number,
    radius: number,
  ): void {
    const count = this.rt.queryCircle(x, z, radius, this.slots);
    const source = this.load(index);
    source.aoeRadius = radius;
    for (let found = 0; found < count; found += 1) {
      dealDirect(this.rt, this.slots[found]!, source.damage, source);
    }
  }

  private resolveStun(
    x: number,
    z: number,
    radius: number,
    seconds: number,
  ): void {
    const count = this.rt.queryCircle(x, z, radius, this.slots);
    for (let found = 0; found < count; found += 1) {
      const slot = this.slots[found]!;
      const scale = isBoss(this.rt, slot) ? BOSS_CROWD_CONTROL_MULTIPLIER : 1;
      this.rt.stunEnemy(slot, seconds * scale);
    }
  }
}
