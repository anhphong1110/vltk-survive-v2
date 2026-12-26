import type { LegendarySpecOf } from "../../data/gear/index.ts";
import type { SimRuntime } from "../state.ts";
import { announceLegendary } from "./announce.ts";

export class BloodShield {
  amount = 0;
  private secondsLeft = 0;
  private reactiveHeal = 0;

  constructor(
    private readonly rt: SimRuntime,
    private readonly params: LegendarySpecOf<"huyetTamY">["params"],
  ) {}

  tick(): void {
    this.clampToShield();
    if (this.amount <= 0) return;
    this.secondsLeft -= this.rt.dt;
    if (this.secondsLeft > 1e-6) return;
    this.rt.snapshot.hero.shield -= this.amount;
    this.amount = 0;
  }

  clampToShield(): void {
    this.amount = Math.min(this.amount, this.rt.snapshot.hero.shield);
  }

  excludeHeal(heal: number): void {
    this.reactiveHeal += heal;
  }

  settle(heal: number, missingHp: number): void {
    const excess = heal - this.reactiveHeal - missingHp;
    this.reactiveHeal = 0;
    const { hero } = this.rt.snapshot;
    if (excess <= 0 || hero.hp <= 0) return;
    this.clampToShield();
    const room = hero.maxHp * this.params.shieldMaxHpPct - this.amount;
    const gain = Math.max(
      0,
      Math.min(
        excess * (1 + this.rt.loadout.shieldPct),
        room,
        hero.maxHp - hero.shield,
      ),
    );
    hero.shield += gain;
    if (this.amount <= 0 && gain > 0) {
      announceLegendary(this.rt, "huyetTamY", hero.x, hero.z);
    }
    this.amount += gain;
    this.secondsLeft = this.params.shieldSeconds;
  }
}
