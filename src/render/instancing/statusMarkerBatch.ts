import { PlaneGeometry } from "three";
import {
  ENTITY_FLAGS,
  hasAffix,
  MAX_ACTIVE_ENEMIES,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type { EnemyBuffer } from "../../contracts/index.ts";
import { interpolate } from "../math.ts";
import {
  createStatusGlyphMaterial,
  GLYPH_ATTRIBUTE,
  STATUS_GLYPHS,
  type StatusGlyph,
} from "../shaders/statusGlyph.ts";
import { InstanceBatch } from "./instanceBatch.ts";

export const MAX_GLYPHS_PER_ENEMY = 2;

const HEIGHT_GAP = 0.25;
const PAIR_OFFSET = 0.52;
const SHIELDED_BIT = ENTITY_FLAGS.shielded;

const GLYPH_PRIORITY: readonly StatusGlyph[] = [
  "stunned",
  "shielded",
  "tanKhi",
  "armored",
  "lienKet",
  "phanChan",
  "hoaHoan",
  "hanSuong",
  "phanTach",
  "tocHanh",
  "burning",
  "bleeding",
  "slowed",
];

function hasGlyph(
  glyph: StatusGlyph,
  flags: number,
  affixMask: number,
): boolean {
  switch (glyph) {
    case "stunned":
    case "shielded":
    case "burning":
    case "bleeding":
    case "slowed":
      return (flags & ENTITY_FLAGS[glyph]) !== 0;
    case "armored":
      return hasAffix(affixMask, "hoGiap") && (flags & SHIELDED_BIT) === 0;
    default:
      return hasAffix(affixMask, glyph);
  }
}

export class StatusMarkerBatch {
  readonly batch = new InstanceBatch({
    name: "statusMarkers",
    geometry: new PlaneGeometry(1, 1),
    material: createStatusGlyphMaterial(),
    capacity: MAX_ACTIVE_ENEMIES * MAX_GLYPHS_PER_ENEMY,
  });
  private readonly glyphs = this.batch.addAttribute(GLYPH_ATTRIBUTE, 2);
  private readonly active = new Uint8Array(MAX_GLYPHS_PER_ENEMY);
  private count = 0;

  update(
    enemies: EnemyBuffer,
    alpha: number,
    spriteHeights: Float32Array,
  ): void {
    this.count = 0;
    const total = Math.min(enemies.count, MAX_ACTIVE_ENEMIES);
    for (let index = 0; index < total; index += 1) {
      const shown = this.collect(
        enemies.flags[index]!,
        enemies.affixMask[index]!,
      );
      if (shown === 0) continue;
      this.batch.position.y = spriteHeights[index]! + HEIGHT_GAP;
      this.writeGlyphs(enemies, index, alpha, shown);
    }
    this.batch.commit(this.count);
  }

  private collect(flags: number, affixMask: number): number {
    let shown = 0;
    for (let rank = 0; rank < GLYPH_PRIORITY.length; rank += 1) {
      if (shown === MAX_GLYPHS_PER_ENEMY) break;
      const glyph = GLYPH_PRIORITY[rank]!;
      if (!hasGlyph(glyph, flags, affixMask)) continue;
      this.active[shown] = STATUS_GLYPHS.indexOf(glyph);
      shown += 1;
    }
    return shown;
  }

  private writeGlyphs(
    enemies: EnemyBuffer,
    index: number,
    alpha: number,
    shown: number,
  ): void {
    this.batch.position.set(
      suToWorldUnits(
        interpolate(enemies.previousX[index]!, enemies.x[index]!, alpha),
      ),
      this.batch.position.y,
      suToWorldUnits(
        interpolate(enemies.previousZ[index]!, enemies.z[index]!, alpha),
      ),
    );
    for (let rank = 0; rank < shown; rank += 1) {
      this.batch.write(this.count);
      this.glyphs[this.count * 2] = this.active[rank]!;
      this.glyphs[this.count * 2 + 1] =
        shown === 1 ? 0 : (rank * 2 - 1) * PAIR_OFFSET;
      this.count += 1;
    }
  }
}
