export const STATS = [
  "maxHp",
  "armor",
  "armorPen",
  "damagePct",
  "attackSpeedPct",
  "critChance",
  "moveSpeedPct",
  "lifeStealPct",
  "pickupRadiusPct",
] as const;
export type StatId = (typeof STATS)[number];

export interface StatLine {
  readonly stat: StatId;
  readonly value: number;
}
