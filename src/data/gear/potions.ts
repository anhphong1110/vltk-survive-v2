import {
  POTIONS,
  POTION_SPECS,
  ZONES,
  potionPurchaseCap,
  type PotionId,
} from "../../contracts/index.ts";
import type { PotionSpec } from "../schema.ts";

const NAMES: Readonly<Record<PotionId, string>> = {
  lucDan: "Lực Đan",
  tocDan: "Tốc Đan",
  tamDan: "Tâm Đan",
  huyetDan: "Huyết Đan",
  thietDan: "Thiết Đan",
};

export const POTION_CATALOG: readonly PotionSpec[] = POTIONS.map((id) => ({
  id,
  name: NAMES[id],
  bonus: POTION_SPECS[id].bonus,
  baseCost: POTION_SPECS[id].baseCost,
  capByZone: ZONES.map((zone) => potionPurchaseCap(id, zone)),
}));
