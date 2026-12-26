import type { LegendarySpecOf } from "../../data/gear/index.ts";
import type { SimRuntime } from "../state.ts";
import { isHeroInTelegraph } from "../systems/areaSystem.ts";
import { announceLegendary } from "./announce.ts";

const CLOCK_EPSILON = 1e-6;

export class DangerDodge {
  cooldownSeconds = 0;
  hasteSeconds = 0;
  private usedThisDash = false;

  constructor(
    private readonly rt: SimRuntime,
    private readonly params: LegendarySpecOf<"ungCuoiGio">["params"],
    private readonly effectCooldownSeconds: number,
  ) {}

  get attackSpeedMultiplier(): number {
    return this.hasteSeconds > 0 ? 1 + this.params.attackSpeedPct : 1;
  }

  tick(): void {
    const { dt } = this.rt;
    this.cooldownSeconds = Math.max(0, this.cooldownSeconds - dt);
    this.hasteSeconds = Math.max(0, this.hasteSeconds - dt);
  }

  onDashStart(): void {
    this.usedThisDash = false;
    this.watchTelegraphs();
  }

  private ready(): boolean {
    return (
      !this.usedThisDash &&
      this.cooldownSeconds <= CLOCK_EPSILON &&
      this.rt.heroMotion.invulnerableSeconds > 0
    );
  }

  watchTelegraphs(): void {
    if (!this.ready()) return;
    const { telegraphs } = this.rt;
    const grace = this.params.graceSeconds + CLOCK_EPSILON;
    for (let slot = 0; slot < telegraphs.count; slot += 1) {
      const remaining =
        telegraphs.durationSeconds[slot]! - telegraphs.elapsedSeconds[slot]!;
      if (telegraphs.damage[slot]! <= 0 || remaining > grace) continue;
      if (!isHeroInTelegraph(this.rt, slot)) continue;
      this.trigger();
      return;
    }
  }

  onProjectileTouch(): void {
    if (this.ready()) this.trigger();
  }

  private trigger(): void {
    const { heroMotion, snapshot } = this.rt;
    this.usedThisDash = true;
    this.cooldownSeconds = this.effectCooldownSeconds;
    this.hasteSeconds = this.params.hasteSeconds;
    heroMotion.dashCooldownSeconds *= 1 - this.params.dashCooldownRefundPct;
    announceLegendary(this.rt, "ungCuoiGio", snapshot.hero.x, snapshot.hero.z);
  }
}
