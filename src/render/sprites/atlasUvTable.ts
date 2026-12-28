import {
  ANIMATION_FRAMES,
  MAX_ANIMATION_FRAMES,
  SPRITE_ANIMATIONS,
} from "./spriteAnimations.ts";
import { SPRITE_DIRECTIONS } from "./spriteDirections.ts";

export interface AtlasManifest {
  readonly frames: Readonly<Record<string, readonly number[]>>;
}

const FRAMES_PER_ANIMATION = SPRITE_DIRECTIONS.length * MAX_ANIMATION_FRAMES;
const FRAMES_PER_CHARACTER = SPRITE_ANIMATIONS.length * FRAMES_PER_ANIMATION;

export class AtlasUvTable {
  readonly rects: Float32Array;

  constructor(private readonly characters: readonly string[]) {
    this.rects = new Float32Array(characters.length * FRAMES_PER_CHARACTER * 4);
  }

  offset(
    character: number,
    animation: number,
    direction: number,
    frame: number,
  ): number {
    return (
      (character * FRAMES_PER_CHARACTER +
        animation * FRAMES_PER_ANIMATION +
        direction * MAX_ANIMATION_FRAMES +
        frame) *
      4
    );
  }

  fill({ frames }: AtlasManifest): void {
    this.characters.forEach((character, characterIndex) => {
      SPRITE_ANIMATIONS.forEach((animation, animationIndex) => {
        SPRITE_DIRECTIONS.forEach((direction, directionIndex) => {
          const count = ANIMATION_FRAMES[animationIndex]!;
          for (let frame = 0; frame < count; frame += 1) {
            const key = `${character}_${animation}_${direction}_0${frame}`;
            const rect = frames[key];
            if (!rect) continue;
            this.rects.set(
              rect,
              this.offset(
                characterIndex,
                animationIndex,
                directionIndex,
                frame,
              ),
            );
          }
        });
      });
    });
  }

  copy(offset: number, target: Float32Array, slot: number): void {
    const to = slot * 4;
    target[to] = this.rects[offset]!;
    target[to + 1] = this.rects[offset + 1]!;
    target[to + 2] = this.rects[offset + 2]!;
    target[to + 3] = this.rects[offset + 3]!;
  }
}
