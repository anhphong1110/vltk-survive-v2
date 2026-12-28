import type { HeroSnapshot } from "../../contracts/index.ts";
import {
  ANIMATION,
  loopFrame,
  onceFrame,
} from "../sprites/spriteAnimations.ts";

const HIT_MS = 167;
const ATTACK_MS = 500;
const MOVING_THRESHOLD_SU = 0.01;

export class HeroAnimator {
  animation: number = ANIMATION.idle;
  frame = 0;
  private startMs = 0;
  private hitUntilMs = 0;
  private attackUntilMs = 0;
  private hp = 0;
  private cooldowns: Float32Array | undefined;

  update(hero: HeroSnapshot, nowMs: number): void {
    if (hero.hp < this.hp) this.hitUntilMs = nowMs + HIT_MS;
    this.hp = hero.hp;
    if (this.firedSkill(hero.skillCooldownSeconds)) {
      this.attackUntilMs = nowMs + ATTACK_MS;
    }
    const next = this.choose(hero, nowMs);
    if (next !== this.animation) {
      this.animation = next;
      this.startMs = nowMs;
    }
    const seconds = Math.max(0, nowMs - this.startMs) / 1000;
    this.frame =
      next === ANIMATION.die
        ? onceFrame(next, seconds)
        : loopFrame(next, seconds);
  }

  private choose(hero: HeroSnapshot, nowMs: number): number {
    if (hero.hp <= 0 && hero.maxHp > 0) return ANIMATION.die;
    if (nowMs < this.hitUntilMs) return ANIMATION.hit;
    if (nowMs < this.attackUntilMs) return ANIMATION.attack;
    const moved =
      Math.abs(hero.x - hero.previousX) + Math.abs(hero.z - hero.previousZ);
    return moved > MOVING_THRESHOLD_SU ? ANIMATION.run : ANIMATION.idle;
  }

  private firedSkill(current: Float32Array): boolean {
    this.cooldowns ??= Float32Array.from(current);
    let fired = false;
    for (let index = 0; index < current.length; index += 1) {
      if (current[index]! > this.cooldowns[index]!) fired = true;
      this.cooldowns[index] = current[index]!;
    }
    return fired;
  }
}
