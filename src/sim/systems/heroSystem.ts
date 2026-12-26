import { xpToNext } from "../../contracts/hero.ts";
import type { SimInput } from "../../contracts/sim.ts";
import { clampX, clampZ } from "../combat/spawns.ts";
import type { HeroMotion, SimRuntime } from "../state.ts";

export const HERO_RADIUS_SU = 14;
export const DASH_SECONDS = 0.12;

export function createHeroMotion(): HeroMotion {
  return {
    dashSeconds: 0,
    dashX: 0,
    dashZ: 0,
    dashCooldownSeconds: 0,
    invulnerableSeconds: 0,
    hitGraceSeconds: 0,
  };
}

function startDash(rt: SimRuntime, moveX: number, moveZ: number): void {
  const { heroMotion: motion, stats } = rt;
  const { hero } = rt.snapshot;
  const length = Math.sqrt(moveX * moveX + moveZ * moveZ);
  motion.dashX = length > 0 ? moveX / length : Math.cos(hero.facingRadians);
  motion.dashZ = length > 0 ? moveZ / length : Math.sin(hero.facingRadians);
  motion.dashSeconds = DASH_SECONDS;
  motion.dashCooldownSeconds = rt.legendary.dashCooldownSeconds(
    stats.dashCooldownSeconds,
  );
  motion.invulnerableSeconds = stats.dashInvulnerableSeconds;
  const event = rt.events.emit("heroDashed");
  event.x = hero.x;
  event.z = hero.z;
  rt.legendary.onDashStart();
}

export function updateHeroMovement(
  rt: SimRuntime,
  input: Readonly<SimInput>,
): void {
  const { heroMotion: motion, stats, dt } = rt;
  const { hero } = rt.snapshot;
  motion.dashCooldownSeconds = Math.max(0, motion.dashCooldownSeconds - dt);
  motion.invulnerableSeconds = Math.max(0, motion.invulnerableSeconds - dt);
  motion.hitGraceSeconds = Math.max(0, motion.hitGraceSeconds - dt);
  const length = Math.sqrt(input.moveX ** 2 + input.moveZ ** 2);
  const scale = length > 1 ? 1 / length : 1;
  const moveX = input.moveX * scale;
  const moveZ = input.moveZ * scale;
  const ready = motion.dashCooldownSeconds <= 0 && motion.dashSeconds <= 0;
  if (input.dash && ready) startDash(rt, moveX, moveZ);
  if (length > 0) hero.facingRadians = Math.atan2(moveZ, moveX);
  if (motion.dashSeconds > 0) {
    const step = Math.min(dt, motion.dashSeconds);
    const speed = stats.dashDistance / DASH_SECONDS;
    hero.x = clampX(hero.x + motion.dashX * speed * step);
    hero.z = clampZ(hero.z + motion.dashZ * speed * step);
    motion.dashSeconds -= step;
    if (motion.dashSeconds <= 0) rt.legendary.onDashEnd();
  } else {
    const speed = stats.moveSpeed * rt.buffModifiers.moveSpeedMultiplier;
    hero.x = clampX(hero.x + moveX * speed * dt);
    hero.z = clampZ(hero.z + moveZ * speed * dt);
  }
  writeDashSnapshot(rt);
}

export function writeDashSnapshot(rt: SimRuntime): void {
  const { heroMotion: motion } = rt;
  const { hero } = rt.snapshot;
  hero.dashCooldownSeconds = motion.dashCooldownSeconds;
  hero.dashing = motion.dashSeconds > 0;
  hero.invulnerable = motion.invulnerableSeconds > 0;
}

export function gainHeroXp(rt: SimRuntime, amount: number): void {
  const { hero } = rt.snapshot;
  hero.xp += amount;
  while (hero.xp >= xpToNext(hero.level)) {
    hero.xp -= xpToNext(hero.level);
    hero.level += 1;
  }
}
