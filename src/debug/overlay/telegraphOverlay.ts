import type { Color } from "three";
import {
  ENTITY_FLAGS,
  MAX_ACTIVE_ENEMIES,
  MAX_ACTIVE_TELEGRAPHS,
  TELEGRAPH_KINDS,
} from "../../contracts/index.ts";
import type { TelegraphBuffer, WorldSnapshot } from "../../contracts/index.ts";
import { clampUnit, interpolate } from "../../render/math.ts";
import { HERO_RADIUS_SU } from "../../sim/systems/heroSystem.ts";
import { overlayColor, SegmentBatch } from "./segmentBatch.ts";

const STEPS = 32;
const WINDUP_STEPS = 12;
const WINDUP_GAP_SU = 6;
const SEGMENTS_PER_TELEGRAPH = STEPS * 5;
const CIRCLE = TELEGRAPH_KINDS.indexOf("circle");
const RING = TELEGRAPH_KINDS.indexOf("ring");
const CONE = TELEGRAPH_KINDS.indexOf("cone");

export const TELEGRAPH_COLORS = {
  shape: overlayColor(0xffee00),
  hitReach: overlayColor(0xffffff),
  progress: overlayColor(0xff3300),
  windup: overlayColor(0xffaa00),
} as const;

export class TelegraphOverlay {
  readonly batch = new SegmentBatch(
    "debugTelegraphs",
    MAX_ACTIVE_TELEGRAPHS * SEGMENTS_PER_TELEGRAPH +
      MAX_ACTIVE_ENEMIES * WINDUP_STEPS,
  );

  update(world: Readonly<WorldSnapshot>, alpha: number): void {
    this.batch.begin();
    const { telegraphs } = world;
    for (let slot = 0; slot < telegraphs.count; slot += 1) {
      this.addTelegraph(telegraphs, slot);
    }
    this.addWindups(world, alpha);
    this.batch.commit();
  }

  private addTelegraph(marks: TelegraphBuffer, slot: number): void {
    const shape = marks.shapeIndex[slot]!;
    const x = marks.x[slot]!;
    const z = marks.z[slot]!;
    const a = marks.extentA[slot]!;
    const b = marks.extentB[slot]!;
    const facing = marks.facingRadians[slot]!;
    const progress = clampUnit(marks.progress[slot]!);
    const { shape: outline, hitReach, progress: fill } = TELEGRAPH_COLORS;
    const strikes = marks.strikes[slot] !== 0;
    const reach = HERO_RADIUS_SU;
    if (shape === CIRCLE) {
      this.batch.circle(x, z, a, STEPS, outline);
      if (strikes) this.batch.circle(x, z, a + reach, STEPS, hitReach);
      this.batch.circle(x, z, a * progress, STEPS, fill);
    } else if (shape === RING) {
      this.batch.circle(x, z, a, STEPS, outline);
      this.batch.circle(x, z, b, STEPS, outline);
      if (strikes) {
        this.batch.circle(x, z, Math.max(0, a - reach), STEPS, hitReach);
        this.batch.circle(x, z, b + reach, STEPS, hitReach);
      }
      this.batch.circle(x, z, a + (b - a) * progress, STEPS, fill);
    } else if (shape === CONE) {
      this.addCone(x, z, a, facing, b, outline);
      if (strikes) this.addCone(x, z, a + reach, facing, b, hitReach);
      this.addCone(x, z, a * progress, facing, b, fill);
    } else {
      this.addLine(x, z, a, b, facing, outline);
      if (strikes) this.addLine(x, z, a, b + reach, facing, hitReach);
      this.addLine(x, z, a * progress, b, facing, fill);
    }
  }

  private addCone(
    x: number,
    z: number,
    radius: number,
    facing: number,
    halfAngle: number,
    color: Color,
  ): void {
    const from = facing - halfAngle;
    const to = facing + halfAngle;
    this.batch.arc(x, z, radius, from, halfAngle * 2, STEPS, color);
    this.batch.segment(
      x,
      z,
      x + Math.cos(from) * radius,
      z + Math.sin(from) * radius,
      color,
    );
    this.batch.segment(
      x,
      z,
      x + Math.cos(to) * radius,
      z + Math.sin(to) * radius,
      color,
    );
  }

  private addLine(
    x: number,
    z: number,
    length: number,
    halfWidth: number,
    facing: number,
    color: Color,
  ): void {
    const alongX = Math.cos(facing) * length;
    const alongZ = Math.sin(facing) * length;
    const sideX = -Math.sin(facing) * halfWidth;
    const sideZ = Math.cos(facing) * halfWidth;
    const leftX = x + sideX;
    const leftZ = z + sideZ;
    const rightX = x - sideX;
    const rightZ = z - sideZ;
    const endLeftX = leftX + alongX;
    const endLeftZ = leftZ + alongZ;
    const endRightX = rightX + alongX;
    const endRightZ = rightZ + alongZ;
    this.batch.segment(leftX, leftZ, endLeftX, endLeftZ, color);
    this.batch.segment(endLeftX, endLeftZ, endRightX, endRightZ, color);
    this.batch.segment(endRightX, endRightZ, rightX, rightZ, color);
    this.batch.segment(rightX, rightZ, leftX, leftZ, color);
  }

  private addWindups(world: Readonly<WorldSnapshot>, alpha: number): void {
    const { enemies } = world;
    for (let slot = 0; slot < enemies.count; slot += 1) {
      if (!(enemies.flags[slot]! & ENTITY_FLAGS.windup)) continue;
      this.batch.circle(
        interpolate(enemies.previousX[slot]!, enemies.x[slot]!, alpha),
        interpolate(enemies.previousZ[slot]!, enemies.z[slot]!, alpha),
        enemies.radius[slot]! + WINDUP_GAP_SU,
        WINDUP_STEPS,
        TELEGRAPH_COLORS.windup,
      );
    }
  }
}
