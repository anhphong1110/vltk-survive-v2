import { B12_BOSSES } from "./bosses/b12.ts";
import { B34_BOSSES } from "./bosses/b34.ts";
import { ZONE12_ENEMIES } from "./enemies/zone12.ts";
import { ZONE34_ENEMIES } from "./enemies/zone34.ts";
import type { BossSpec, EnemySpec } from "./schema.ts";

export const ALL_ENEMIES: readonly EnemySpec[] = [
  ...ZONE12_ENEMIES,
  ...ZONE34_ENEMIES,
];

export const ALL_BOSSES: readonly BossSpec[] = [...B12_BOSSES, ...B34_BOSSES];
