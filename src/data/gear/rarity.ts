import type { GearRarity } from "../../contracts/index.ts";

export { socketCount } from "../../rules/economy.ts";

export interface RarityColor {
  readonly frame: string;
  readonly inner: string | null;
}

export const RARITY_COLORS: Readonly<Record<GearRarity, RarityColor>> = {
  common: { frame: "#B7C4CC", inner: null },
  uncommon: { frame: "#4F8DFF", inner: null },
  rare: { frame: "#FFD05B", inner: null },
  legendary: { frame: "#FFD05B", inner: "#E5484D" },
};
