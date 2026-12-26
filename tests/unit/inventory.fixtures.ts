import type { ElementId } from "../../src/contracts/elements.ts";
import type {
  GearDefId,
  GearInstance,
  GearRarity,
  GearSlot,
} from "../../src/contracts/gear.ts";
import type { RunInventory } from "../../src/contracts/run.ts";
import { gearTemplate } from "../../src/data/gear/aggregate.ts";
import { emptyInventory } from "../../src/sim/run/inventory.ts";

export function gear(
  instanceId: number,
  defId: GearDefId,
  element: ElementId,
  rarity: GearRarity = "common",
  sockets: GearInstance["sockets"] = [],
): GearInstance {
  const { slot } = gearTemplate(defId);
  return { instanceId, defId, slot, rarity, element, sockets };
}

export function inventoryWith(
  worn: readonly GearInstance[],
  bag: readonly GearInstance[] = [],
  extra: Partial<RunInventory> = {},
): RunInventory {
  const empty = emptyInventory();
  const equipped = { ...empty.equipped } as Record<GearSlot, number | null>;
  for (const item of worn) equipped[item.slot] = item.instanceId;
  const all = [...worn, ...bag];
  return {
    ...empty,
    gear: all,
    nextGearInstanceId: Math.max(-1, ...all.map((i) => i.instanceId)) + 1,
    equipped,
    ...extra,
  };
}

export function fullRing(): GearInstance[] {
  return [
    gear(1, "gear:thietKiem", "kim"),
    gear(2, "gear:voBao", "thuy"),
    gear(3, "gear:nonLa", "moc"),
    gear(4, "gear:haiCo", "hoa"),
    gear(5, "gear:ngocBoi", "tho"),
  ];
}
