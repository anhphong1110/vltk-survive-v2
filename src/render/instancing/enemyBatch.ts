import { Color, Matrix4, Vector3 } from "three";
import type { IUniform } from "three";
import {
  ENTITY_FLAGS,
  MAX_ACTIVE_ENEMIES,
  suToWorldUnits,
} from "../../contracts/index.ts";
import type { EnemyBuffer, HostileKindId } from "../../contracts/index.ts";
import { interpolate, yawFromFacing } from "../math.ts";
import {
  MOB_MOTION_ATTRIBUTE,
  MOB_STATUS_ATTRIBUTE,
} from "../shaders/mobAnimation.ts";
import { createSpriteMaterial } from "../shaders/spriteBillboard.ts";
import { loadManifest } from "../sprites/assetLoader.ts";
import { AtlasUvTable, type AtlasManifest } from "../sprites/atlasUvTable.ts";
import {
  BOSS_SPRITE_SIZE,
  ELITE_SPRITE_SIZE,
  EnemyKindTable,
  MOB_CHARACTERS,
  SPLIT_SCALE,
  SWARM_SPRITE_SIZE,
} from "../sprites/enemyKinds.ts";
import { SpriteBatch } from "../sprites/spriteBatch.ts";
import {
  facingSector,
  SECTOR_DIRECTION,
  SECTOR_FLIP,
} from "../sprites/spriteDirections.ts";
import { PAPER_HEX } from "../vfx/elementPalettes.ts";
import { AnimationClock } from "./animationClock.ts";
import { enemyAnimation, enemyFrame, isMoving } from "./enemySprites.ts";
import type { InstanceBatch } from "./instanceBatch.ts";
import { createElementPalette, createPalette } from "./palette.ts";
import { RING_STYLE, type BlobShadowBatch } from "./shadowBatch.ts";

const PHASE_PER_UID = 2.399963;
const MOB_DITHER_RADIUS = 1;
const ATLAS_SIZE = 2048;
const ELITE_OUTLINE_PIXELS = 1.5;
const BOSS_OUTLINE_PIXELS = 2;
const FALLBACK_TINT = 0.55;
const OUTLINE_HEXES = [0xffd05b, 0xfff6da] as const;

function createMobTints(): Float32Array {
  const paper = new Color(PAPER_HEX);
  const elements = createElementPalette();
  const hexes = Array.from({ length: elements.length / 3 }, (_, index) =>
    new Color()
      .fromArray(elements, index * 3)
      .lerp(paper, FALLBACK_TINT)
      .getHex(),
  );
  return createPalette([...hexes, 0xffffff]);
}

export class EnemyBatch {
  readonly batch: InstanceBatch;
  readonly spriteSizes = new Float32Array(MAX_ACTIVE_ENEMIES);
  private readonly sprites: SpriteBatch;
  private readonly motion: Float32Array;
  private readonly status: Float32Array;
  private readonly ringStyles = new Uint8Array(MAX_ACTIVE_ENEMIES);
  private readonly tints = createMobTints();
  private readonly outlinePalette = createPalette(OUTLINE_HEXES);
  private readonly elementPalette = createElementPalette();
  private readonly kinds = new EnemyKindTable();
  private readonly animationClock = new AnimationClock();
  private readonly atlas = new AtlasUvTable(MOB_CHARACTERS);
  private readonly matrix = new Matrix4();
  private readonly shadowPosition = new Vector3();
  private readonly shadowScale = new Vector3();

  constructor(
    private readonly time: IUniform<number>,
    flashing: IUniform<number>,
    heroPosition: IUniform<Vector3>,
  ) {
    this.sprites = new SpriteBatch({
      name: "enemies",
      capacity: MAX_ACTIVE_ENEMIES,
      material: createSpriteMaterial({
        atlas: "sprites/mobs_z1.webp",
        atlasSize: ATLAS_SIZE,
        heroPosition,
        ditherRadius: MOB_DITHER_RADIUS,
        mob: { time, flashing },
      }),
      tinted: true,
    });
    this.batch = this.sprites.batch;
    this.motion = this.batch.addAttribute(MOB_MOTION_ATTRIBUTE, 4);
    this.status = this.batch.addAttribute(MOB_STATUS_ATTRIBUTE, 2);
    loadManifest<AtlasManifest>("sprites/mobs_z1.json", (manifest) =>
      this.atlas.fill(manifest),
    );
  }

  update(
    enemies: EnemyBuffer,
    hostileKinds: readonly HostileKindId[],
    alpha: number,
    shadows: BlobShadowBatch,
  ): void {
    this.kinds.sync(hostileKinds);
    this.animationClock.beginFrame();
    const count = Math.min(enemies.count, this.batch.capacity);
    for (let index = 0; index < count; index += 1) {
      this.batch.position.set(
        suToWorldUnits(
          interpolate(enemies.previousX[index]!, enemies.x[index]!, alpha),
        ),
        0,
        suToWorldUnits(
          interpolate(enemies.previousZ[index]!, enemies.z[index]!, alpha),
        ),
      );
      this.batch.scale.setScalar(suToWorldUnits(enemies.radius[index]!));
      this.batch.yaw = yawFromFacing(enemies.facingRadians[index]!);
      this.batch.write(index);
      this.writeSprite(enemies, index);
      this.writeFrame(enemies, index);
      this.writeState(enemies, index);
    }
    this.batch.commit(count);
    this.castShadows(enemies, count, shadows, true);
    this.castShadows(enemies, count, shadows, false);
  }

  private writeSprite(enemies: EnemyBuffer, index: number): void {
    const kind = enemies.kindIndex[index]!;
    const flags = enemies.flags[index]!;
    const boss = (flags & ENTITY_FLAGS.boss) !== 0;
    const split = !boss && this.kinds.isSplitMinion(kind, enemies.radius[index]!);
    const elite = !boss && !split && (flags & ENTITY_FLAGS.elite) !== 0;
    let size = boss ? BOSS_SPRITE_SIZE : SWARM_SPRITE_SIZE;
    if (elite) size = ELITE_SPRITE_SIZE;
    if (split) size *= SPLIT_SCALE;
    this.spriteSizes[index] = size;

    let ring: number = RING_STYLE.none;
    let outline = 0;
    if (boss) {
      ring = RING_STYLE.boss;
      outline = BOSS_OUTLINE_PIXELS;
    } else if (elite) {
      ring = RING_STYLE.elite;
      outline = ELITE_OUTLINE_PIXELS;
    }
    this.ringStyles[index] = ring;

    const facing = facingSector(enemies.facingRadians[index]!);
    this.sprites.style(index, size, SECTOR_FLIP[facing]!, outline, 0);
    this.writeColors(enemies, index, boss);
  }

  private writeColors(
    enemies: EnemyBuffer,
    index: number,
    boss: boolean,
  ): void {
    const kind = enemies.kindIndex[index]!;
    const element = enemies.elementIndex[index]!;
    const untinted = this.tints.length / 3 - 1;
    this.batch.tint(
      index,
      this.tints,
      this.kinds.isTinted(kind) ? element : untinted,
    );
    const reactive = boss && this.kinds.isReactiveBoss(kind);
    const palette = reactive ? this.elementPalette : this.outlinePalette;
    const from = (reactive ? element : boss ? 1 : 0) * 3;
    const to = index * 3;
    this.sprites.outlineColors[to] = palette[from]!;
    this.sprites.outlineColors[to + 1] = palette[from + 1]!;
    this.sprites.outlineColors[to + 2] = palette[from + 2]!;
  }

  private writeFrame(enemies: EnemyBuffer, index: number): void {
    const animation = enemyAnimation(enemies, index);
    const facing = facingSector(enemies.facingRadians[index]!);
    this.atlas.copy(
      this.atlas.offset(
        this.kinds.characterOf(enemies.kindIndex[index]!),
        animation,
        SECTOR_DIRECTION[facing]!,
        enemyFrame(
          enemies,
          index,
          animation,
          this.time.value,
          this.animationClock,
        ),
      ),
      this.sprites.uvRects,
      index,
    );
  }

  private writeState(enemies: EnemyBuffer, index: number): void {
    const flags = enemies.flags[index]!;
    const motion = index * 4;
    this.motion[motion] = (enemies.uid[index]! * PHASE_PER_UID) % (Math.PI * 2);
    this.motion[motion + 1] = isMoving(enemies, index) ? 1 : 0;
    this.motion[motion + 2] = flags & ENTITY_FLAGS.windup ? 1 : 0;
    this.motion[motion + 3] = flags & ENTITY_FLAGS.recentlyHit ? 1 : 0;
    this.status[index * 2] = flags;
    this.status[index * 2 + 1] = enemies.hpRatio[index]!;
  }

  private castShadows(
    enemies: EnemyBuffer,
    count: number,
    shadows: BlobShadowBatch,
    ringed: boolean,
  ): void {
    for (let index = 0; index < count; index += 1) {
      const ring = this.ringStyles[index]!;
      if ((ring !== RING_STYLE.none) !== ringed) continue;
      this.batch.mesh.getMatrixAt(index, this.matrix);
      this.shadowPosition.setFromMatrixPosition(this.matrix);
      this.shadowScale.setScalar(suToWorldUnits(enemies.radius[index]!));
      shadows.addUnder(this.shadowPosition, this.shadowScale, ring);
    }
  }
}
