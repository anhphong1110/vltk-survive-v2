import { SHIELD_BREAK_STUN_CAP_SECONDS } from "../../contracts/gear.ts";
import type { SkillTag } from "../../contracts/skills.ts";
import { relicEffects, setBonusEffects } from "../../data/gear/aggregate.ts";
import type {
  ContentEffect,
  EffectTrigger,
  TriggeredAction,
} from "../../data/schema.ts";
import type { HitSource } from "../definitions.ts";
import type { SimRuntime } from "../state.ts";
import type { ReactionQueue } from "./reactions.ts";

type TriggeredEffect = Extract<ContentEffect, { kind: "triggered" }>;

const SUPPORTED: Readonly<
  Partial<Record<EffectTrigger, TriggeredAction["kind"]>>
> = {
  hit: "strike",
  buffCast: "shield",
  shieldBreak: "stun",
  waveStart: "shield",
  dash: "empower",
};
const EMPOWER_STATS = ["damagePct", "attackSpeedPct"];

function assertSupported(effect: TriggeredEffect): void {
  const { trigger, action, chance } = effect;
  const supported =
    chance === 1 &&
    SUPPORTED[trigger] === action.kind &&
    (action.kind !== "empower" || EMPOWER_STATS.includes(action.bonus.stat));
  if (!supported) {
    throw new Error(`Unsupported gear trigger: ${trigger} ${action.kind}`);
  }
}

function matches(effect: TriggeredEffect, tags: readonly SkillTag[]): boolean {
  if (effect.tags.length === 0) return true;
  for (let index = 0; index < effect.tags.length; index += 1) {
    if (tags.includes(effect.tags[index]!)) return true;
  }
  return false;
}

export class GearTriggers {
  private readonly effects: readonly TriggeredEffect[];
  private readonly cooldowns: Float64Array;
  private readonly boosts: Float64Array;
  private readonly boostSeconds: Float64Array;

  constructor(
    private readonly rt: SimRuntime,
    private readonly queue: ReactionQueue,
  ) {
    this.effects = [
      ...setBonusEffects(rt.setBonusIds),
      ...relicEffects(rt.relicId),
    ].filter((effect) => effect.kind === "triggered");
    this.effects.forEach(assertSupported);
    this.cooldowns = new Float64Array(this.effects.length);
    this.boosts = new Float64Array(this.effects.length);
    this.boostSeconds = new Float64Array(this.effects.length);
    this.fire("waveStart");
  }

  tick(): void {
    const { dt } = this.rt;
    for (let index = 0; index < this.effects.length; index += 1) {
      this.cooldowns[index] = Math.max(0, this.cooldowns[index]! - dt);
      this.boostSeconds[index] = Math.max(0, this.boostSeconds[index]! - dt);
    }
  }

  multiplier(stat: "damagePct" | "attackSpeedPct"): number {
    let total = 1;
    for (let index = 0; index < this.effects.length; index += 1) {
      const { action } = this.effects[index]!;
      if (this.boostSeconds[index]! <= 1e-6) continue;
      if (action.kind !== "empower" || action.bonus.stat !== stat) continue;
      total *= 1 + this.boosts[index]!;
    }
    return total;
  }

  onHit(slot: number, source: HitSource): void {
    const { x, z } = this.rt.enemies.buffer;
    for (let index = 0; index < this.effects.length; index += 1) {
      const effect = this.effects[index]!;
      const { action } = effect;
      if (effect.trigger !== "hit" || action.kind !== "strike") continue;
      if (this.cooldowns[index]! > 1e-6 || !matches(effect, source.tags)) {
        continue;
      }
      this.cooldowns[index] = effect.cooldownSeconds;
      this.queue.strike(
        x[slot]!,
        z[slot]!,
        action.radius,
        source,
        source.damage * action.damagePct,
        action.tags,
      );
    }
  }

  fire(trigger: "buffCast" | "waveStart" | "dash"): void {
    for (let index = 0; index < this.effects.length; index += 1) {
      const effect = this.effects[index]!;
      if (effect.trigger !== trigger || this.cooldowns[index]! > 1e-6) {
        continue;
      }
      this.cooldowns[index] = effect.cooldownSeconds;
      this.resolve(index, effect.action);
    }
  }

  onShieldBreak(): void {
    let seconds = 0;
    let radius = 0;
    for (let index = 0; index < this.effects.length; index += 1) {
      const effect = this.effects[index]!;
      const { action } = effect;
      if (effect.trigger !== "shieldBreak" || action.kind !== "stun") continue;
      if (this.cooldowns[index]! > 1e-6) continue;
      this.cooldowns[index] = effect.cooldownSeconds;
      seconds = Math.max(seconds, action.seconds);
      radius = Math.max(radius, action.radius);
    }
    if (seconds <= 0) return;
    const { x, z } = this.rt.snapshot.hero;
    this.queue.stun(
      x,
      z,
      radius,
      Math.min(SHIELD_BREAK_STUN_CAP_SECONDS, seconds),
    );
  }

  private resolve(index: number, action: TriggeredAction): void {
    const { hero } = this.rt.snapshot;
    if (action.kind === "shield") {
      this.rt.addShield(Math.round(hero.maxHp * action.maxHpPct));
    } else if (action.kind === "empower") {
      this.boosts[index] = action.bonus.value;
      this.boostSeconds[index] = action.seconds;
    }
  }
}
