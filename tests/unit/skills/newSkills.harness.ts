import {
  ELEMENTS,
  type ActiveSkillId,
  type BuffSkillId,
  type ElementId,
  type SkillVariantId,
} from "../../../src/contracts/index.ts";
import {
  BOSS,
  createGearArena,
  DUMMY,
  seconds,
  type TickEvent,
} from "../legendary.harness.ts";

export interface SkillArenaOptions {
  readonly school?: "lietHoa";
  readonly skill?: ActiveSkillId;
  readonly variantId?: SkillVariantId;
  readonly buffs?: readonly BuffSkillId[];
  readonly critChance?: number;
}

export function createSkillArena(options: SkillArenaOptions = {}) {
  const { skill, variantId = null } = options;
  const arena = createGearArena({
    ...(options.school ? { school: options.school } : {}),
    actives: skill
      ? [{ skillId: skill, level: variantId ? 4 : 1, variantId }]
      : [],
    buffs: options.buffs ?? [],
    critChance: options.critChance ?? 0,
  });
  const place = (
    dx: number,
    dz = 0,
    element: ElementId = "tho",
    kind: typeof DUMMY | typeof BOSS = DUMMY,
  ) => {
    const { x, z } = arena.rt.hero;
    const enemy = arena.spawn(x + dx, z + dz, kind);
    arena.rt.enemies.buffer.elementIndex[enemy.slot] =
      ELEMENTS.indexOf(element);
    return enemy;
  };
  const runFor = (duration: number): TickEvent[] =>
    arena.run(seconds(duration));
  const castBuff = (): TickEvent[] => arena.run(1, { buffSlot0: true });
  return { ...arena, place, runFor, castBuff };
}
