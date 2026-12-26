import type { Color } from "three";
import {
  ENTITY_FLAGS,
  MAX_ACTIVE_ENEMIES,
  MAX_ACTIVE_FIELDS,
  MAX_ACTIVE_PICKUPS,
  MAX_ACTIVE_PROJECTILES,
} from "../../contracts/index.ts";
import type { WorldSnapshot } from "../../contracts/index.ts";
import { interpolate } from "../../render/math.ts";
import { RUN_BASE_STATS } from "../../sim/run/heroStart.ts";
import { HERO_RADIUS_SU } from "../../sim/systems/heroSystem.ts";
import { COLLECT_DISTANCE_SU } from "../../sim/systems/pickupSystem.ts";
import { overlayColor, SegmentBatch } from "./segmentBatch.ts";

const STEPS = 24;
const HERO_CIRCLES = 2;
const CIRCLE_CAPACITY =
  HERO_CIRCLES +
  MAX_ACTIVE_ENEMIES +
  MAX_ACTIVE_PROJECTILES +
  MAX_ACTIVE_FIELDS +
  MAX_ACTIVE_PICKUPS;

export const HITBOX_COLORS = {
  hero: overlayColor(0x00ffff),
  magnet: overlayColor(0x2a7f8f),
  normal: overlayColor(0x66ff66),
  elite: overlayColor(0xff9900),
  boss: overlayColor(0xff2222),
  friendlyShot: overlayColor(0x4488ff),
  hostileShot: overlayColor(0xff44ff),
  friendlyField: overlayColor(0x22ccaa),
  hostileField: overlayColor(0xff6688),
  pickup: overlayColor(0xffdd33),
} as const;

function enemyColor(flags: number): Color {
  if (flags & ENTITY_FLAGS.boss) return HITBOX_COLORS.boss;
  if (flags & ENTITY_FLAGS.elite) return HITBOX_COLORS.elite;
  return HITBOX_COLORS.normal;
}

export class HitboxOverlay {
  readonly batch = new SegmentBatch("debugHitboxes", CIRCLE_CAPACITY * STEPS);

  update(world: Readonly<WorldSnapshot>, alpha: number): void {
    this.batch.begin();
    this.addHero(world, alpha);
    this.addEnemies(world, alpha);
    this.addProjectiles(world, alpha);
    this.addFields(world);
    this.addPickups(world);
    this.batch.commit();
  }

  private addHero(world: Readonly<WorldSnapshot>, alpha: number): void {
    const { hero } = world;
    const x = interpolate(hero.previousX, hero.x, alpha);
    const z = interpolate(hero.previousZ, hero.z, alpha);
    this.batch.circle(x, z, HERO_RADIUS_SU, STEPS, HITBOX_COLORS.hero);
    const magnet = RUN_BASE_STATS.pickupRadius;
    this.batch.circle(x, z, magnet, STEPS, HITBOX_COLORS.magnet);
  }

  private addEnemies(world: Readonly<WorldSnapshot>, alpha: number): void {
    const { enemies } = world;
    for (let slot = 0; slot < enemies.count; slot += 1) {
      this.batch.circle(
        interpolate(enemies.previousX[slot]!, enemies.x[slot]!, alpha),
        interpolate(enemies.previousZ[slot]!, enemies.z[slot]!, alpha),
        enemies.radius[slot]!,
        STEPS,
        enemyColor(enemies.flags[slot]!),
      );
    }
  }

  private addProjectiles(world: Readonly<WorldSnapshot>, alpha: number): void {
    const { projectiles: shots } = world;
    for (let slot = 0; slot < shots.count; slot += 1) {
      this.batch.circle(
        interpolate(shots.previousX[slot]!, shots.x[slot]!, alpha),
        interpolate(shots.previousZ[slot]!, shots.z[slot]!, alpha),
        shots.radius[slot]!,
        STEPS,
        shots.hostile[slot]
          ? HITBOX_COLORS.hostileShot
          : HITBOX_COLORS.friendlyShot,
      );
    }
  }

  private addFields(world: Readonly<WorldSnapshot>): void {
    const { fields } = world;
    for (let slot = 0; slot < fields.count; slot += 1) {
      this.batch.circle(
        fields.x[slot]!,
        fields.z[slot]!,
        fields.radius[slot]!,
        STEPS,
        fields.hostile[slot]
          ? HITBOX_COLORS.hostileField
          : HITBOX_COLORS.friendlyField,
      );
    }
  }

  private addPickups(world: Readonly<WorldSnapshot>): void {
    const { pickups } = world;
    for (let slot = 0; slot < pickups.count; slot += 1) {
      this.batch.circle(
        pickups.x[slot]!,
        pickups.z[slot]!,
        COLLECT_DISTANCE_SU,
        STEPS,
        HITBOX_COLORS.pickup,
      );
    }
  }
}
