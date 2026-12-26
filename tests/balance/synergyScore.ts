import {
  GEAR_SLOTS,
  type GearSetId,
  type LegendaryEffectId,
  type RunInventory,
  type SetBonusId,
} from "../../src/contracts/index.ts";
import { gearTemplate } from "../../src/data/gear/aggregate.ts";
import { findGear, ringWearing } from "../../src/rules/gearInventory.ts";
import type { Loadout } from "../../src/rules/simulatedGear.ts";
import type { SynergyAwareness } from "./shopperProfiles.ts";

const SET_PIECE_VALUE = 0.02;
const RING_SLOT_VALUE = 0.02;

interface Worth {
  readonly offense: number;
  readonly survival: number;
}

export interface SynergyContext {
  readonly awareness: SynergyAwareness;
  readonly wantedRingSlots: number;
}

const LEGENDARY_WORTH: Readonly<Record<LegendaryEffectId, Worth>> = {
  canLongVan: { offense: 0.2, survival: 0 },
  doanHonDao: { offense: 0.15, survival: 0 },
  giapVayDong: { offense: 0.05, survival: 0.2 },
  huyetTamY: { offense: 0, survival: 0.25 },
  muLongHac: { offense: 0.05, survival: 0 },
  voAnhQuan: { offense: 0.1, survival: 0 },
  ungCuoiGio: { offense: 0.1, survival: 0.05 },
  hanBangLy: { offense: 0.05, survival: 0.1 },
  ngocBoiSongNgu: { offense: 0.12, survival: 0 },
  amDuongBoi: { offense: 0.12, survival: 0 },
};

const SET_WORTH: Readonly<Partial<Record<SetBonusId, Worth>>> = {
  "thienLoi-4": { offense: 0.25, survival: 0 },
  "huyenVu-4": { offense: 0, survival: 0.25 },
};

function collectedSetPieces(inventory: RunInventory): number {
  const counts = new Map<GearSetId, number>();
  for (const slot of GEAR_SLOTS) {
    const id = inventory.equipped[slot];
    const item = id === null ? undefined : findGear(inventory, id);
    const setId = item && gearTemplate(item.defId).setId;
    if (setId) counts.set(setId, (counts.get(setId) ?? 0) + 1);
  }
  return [...counts.values()].reduce((total, count) => total + count - 1, 0);
}

export function synergyWorth(
  inventory: RunInventory,
  { gear }: Loadout,
  { awareness, wantedRingSlots }: SynergyContext,
): Worth {
  if (awareness === "none") return { offense: 0, survival: 0 };
  const openSlots = ringWearing(inventory).openCount;
  let offense =
    SET_PIECE_VALUE * collectedSetPieces(inventory) +
    RING_SLOT_VALUE * Math.min(openSlots, wantedRingSlots);
  let survival = 0;
  const worths = (gear?.setBonusIds ?? []).map((id) => SET_WORTH[id]);
  if (awareness === "full") {
    worths.push(
      ...(gear?.legendaryEffectIds ?? []).map((id) => LEGENDARY_WORTH[id]),
    );
    offense += gear?.radiusPct ?? 0;
    survival += gear?.shieldPct ?? 0;
  }
  for (const worth of worths) {
    offense += worth?.offense ?? 0;
    survival += worth?.survival ?? 0;
  }
  return { offense, survival };
}
