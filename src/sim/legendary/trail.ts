import type { LegendarySpecOf } from "../../data/gear/index.ts";
import type { SimRuntime } from "../state.ts";

const POINT_CAPACITY = 64;
const POINT_SPACING_SU = 22;
const SLOW_LINGER_SECONDS = 0.1;

export class FrostTrail {
  private readonly x = new Float64Array(POINT_CAPACITY);
  private readonly z = new Float64Array(POINT_CAPACITY);
  private readonly life = new Float64Array(POINT_CAPACITY);
  private head = 0;

  constructor(
    private readonly rt: SimRuntime,
    private readonly params: LegendarySpecOf<"hanBangLy">["params"],
  ) {}

  update(moved: boolean): void {
    const { life } = this;
    for (let index = 0; index < POINT_CAPACITY; index += 1) {
      life[index] = Math.max(0, life[index]! - this.rt.dt);
    }
    if (moved) this.leave();
    this.slowEnemies();
  }

  private leave(): void {
    const { hero } = this.rt.snapshot;
    const last = (this.head + POINT_CAPACITY - 1) % POINT_CAPACITY;
    const near =
      this.life[last]! > 0 &&
      (hero.x - this.x[last]!) ** 2 + (hero.z - this.z[last]!) ** 2 <
        POINT_SPACING_SU ** 2;
    const index = near ? last : this.head;
    this.life[index] = this.params.trailSeconds;
    if (near) return;
    this.x[index] = hero.x;
    this.z[index] = hero.z;
    this.head = (this.head + 1) % POINT_CAPACITY;
  }

  private touches(x: number, z: number, radius: number): boolean {
    const reach = (this.params.trailRadius + radius) ** 2;
    for (let index = 0; index < POINT_CAPACITY; index += 1) {
      if (this.life[index]! <= 0) continue;
      if ((x - this.x[index]!) ** 2 + (z - this.z[index]!) ** 2 <= reach) {
        return true;
      }
    }
    return false;
  }

  private slowEnemies(): void {
    const { enemies, dt } = this.rt;
    const { x, z, radius } = enemies.buffer;
    const { speedMultiplier } = this.params;
    for (let slot = 0; slot < enemies.count; slot += 1) {
      enemies.trailSlowSeconds[slot] = Math.max(
        0,
        enemies.trailSlowSeconds[slot]! - dt,
      );
      if (enemies.hp[slot]! <= 0) continue;
      if (!this.touches(x[slot]!, z[slot]!, radius[slot]!)) continue;
      const otherSlow = enemies.slowSeconds[slot]! > SLOW_LINGER_SECONDS;
      enemies.slowFactor[slot] = otherSlow
        ? Math.min(enemies.slowFactor[slot]!, speedMultiplier)
        : speedMultiplier;
      enemies.slowSeconds[slot] = Math.max(
        enemies.slowSeconds[slot]!,
        SLOW_LINGER_SECONDS,
      );
      enemies.trailSlowSeconds[slot] = SLOW_LINGER_SECONDS;
    }
  }
}
