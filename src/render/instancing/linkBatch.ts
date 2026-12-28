import {
  ELEMENTS,
  MAX_ACTIVE_ENEMIES,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type { EnemyBuffer } from "../../contracts/index.ts";
import { interpolate, yawFromFacing } from "../math.ts";
import {
  createRibbonGeometry,
  createRibbonMaterial,
  RIBBON_JAG_ATTRIBUTE,
} from "../shaders/lightningRibbon.ts";
import { TRANSPARENT_LAYERS } from "../shaders/stencilLayer.ts";
import { HOSTILE_HEX, hexValue } from "../vfx/elementPalettes.ts";
import { SKILL_VFX_SPECS } from "../vfx/skillVfxCatalog.ts";
import { cappedLifetimeMs } from "../vfx/vfxCues.ts";
import { InstanceBatch } from "./instanceBatch.ts";
import { LienKetPairs } from "./lienKetPairs.ts";
import { createElementPalette, createPalette } from "./palette.ts";

export const MAX_ACTIVE_CHAIN_LINKS = 32;

const MAX_TETHERS = MAX_ACTIVE_ENEMIES / 2;
const CHAIN_WIDTH = 0.42;
const TETHER_WIDTH = 0.14;
const CHAIN_HEIGHT = 0.6;
const TETHER_HEIGHT = 0.55;
const CHAIN_MS = SKILL_VFX_SPECS.lienLoi.lifetimeMs;
const CHAIN_ELEMENT = ELEMENTS.indexOf(SKILL_VFX_SPECS.lienLoi.element);
const FLICKER_MS = 60;
const FLICKER_SHAPES = 8;
const TETHER_ORDER = 4.8;

export class LinkBatch {
  readonly batch = new InstanceBatch({
    name: "links",
    geometry: createRibbonGeometry(),
    material: createRibbonMaterial("chain"),
    capacity: MAX_ACTIVE_CHAIN_LINKS,
    tinted: true,
  });
  readonly tethers = new InstanceBatch({
    name: "tethers",
    geometry: createRibbonGeometry(),
    material: createRibbonMaterial("tether"),
    capacity: MAX_TETHERS,
    tinted: true,
  });
  reducedMotion = false;
  private readonly jags = this.batch.addAttribute(RIBBON_JAG_ATTRIBUTE, 1);
  private readonly pairs = new LienKetPairs();
  private readonly fromX = new Float32Array(MAX_ACTIVE_CHAIN_LINKS);
  private readonly fromZ = new Float32Array(MAX_ACTIVE_CHAIN_LINKS);
  private readonly toX = new Float32Array(MAX_ACTIVE_CHAIN_LINKS);
  private readonly toZ = new Float32Array(MAX_ACTIVE_CHAIN_LINKS);
  private readonly endMs = new Float64Array(MAX_ACTIVE_CHAIN_LINKS);
  private readonly chainPalette = createElementPalette();
  private readonly tetherPalette = createPalette([hexValue(HOSTILE_HEX)]);
  private cursor = 0;
  private chainTick = -1;
  private lastX = 0;
  private lastZ = 0;

  constructor() {
    this.batch.mesh.renderOrder = TRANSPARENT_LAYERS.chainLink.renderOrder;
    this.tethers.mesh.renderOrder = TETHER_ORDER;
  }

  chainHit(
    xSu: number,
    zSu: number,
    originXSu: number,
    originZSu: number,
    tick: number,
    nowMs: number,
  ): void {
    const continues = tick === this.chainTick;
    const slot = this.cursor;
    this.cursor = (slot + 1) % MAX_ACTIVE_CHAIN_LINKS;
    this.fromX[slot] = suToWorldUnits(continues ? this.lastX : originXSu);
    this.fromZ[slot] = suToWorldUnits(continues ? this.lastZ : originZSu);
    this.toX[slot] = suToWorldUnits(xSu);
    this.toZ[slot] = suToWorldUnits(zSu);
    this.endMs[slot] = nowMs + cappedLifetimeMs(CHAIN_MS, this.reducedMotion);
    this.chainTick = tick;
    this.lastX = xSu;
    this.lastZ = zSu;
  }

  update(nowMs: number, enemies: EnemyBuffer, alpha: number): void {
    this.writeChains(nowMs);
    this.writeTethers(enemies, alpha);
  }

  private writeChains(nowMs: number): void {
    const shape = Math.floor(nowMs / FLICKER_MS) % FLICKER_SHAPES;
    let count = 0;
    for (let slot = 0; slot < MAX_ACTIVE_CHAIN_LINKS; slot += 1) {
      if (nowMs >= this.endMs[slot]!) continue;
      this.jags[count] = this.reducedMotion
        ? 0
        : 1 + slot * FLICKER_SHAPES + shape;
      this.place(
        this.batch,
        this.fromX[slot]!,
        this.fromZ[slot]!,
        this.toX[slot]!,
        this.toZ[slot]!,
        CHAIN_HEIGHT,
        CHAIN_WIDTH,
      );
      this.batch.write(count);
      this.batch.tint(count, this.chainPalette, CHAIN_ELEMENT);
      count += 1;
    }
    this.batch.commit(count);
  }

  private writeTethers(enemies: EnemyBuffer, alpha: number): void {
    this.pairs.update(enemies);
    for (let index = 0; index < this.pairs.count; index += 1) {
      const from = this.pairs.ownerSlot[index]!;
      const to = this.pairs.partnerSlot[index]!;
      this.place(
        this.tethers,
        suToWorldUnits(
          interpolate(enemies.previousX[from]!, enemies.x[from]!, alpha),
        ),
        suToWorldUnits(
          interpolate(enemies.previousZ[from]!, enemies.z[from]!, alpha),
        ),
        suToWorldUnits(
          interpolate(enemies.previousX[to]!, enemies.x[to]!, alpha),
        ),
        suToWorldUnits(
          interpolate(enemies.previousZ[to]!, enemies.z[to]!, alpha),
        ),
        TETHER_HEIGHT,
        TETHER_WIDTH,
      );
      this.tethers.write(index);
      this.tethers.tint(index, this.tetherPalette, 0);
    }
    this.tethers.commit(this.pairs.count);
  }

  private place(
    batch: InstanceBatch,
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    height: number,
    width: number,
  ): void {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    batch.position.set(fromX + dx / 2, height, fromZ + dz / 2);
    batch.scale.set(Math.hypot(dx, dz), 1, width);
    batch.yaw = yawFromFacing(Math.atan2(dz, dx));
  }
}
