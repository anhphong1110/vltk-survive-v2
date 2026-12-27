import type { GearSlot } from "../../contracts/gear.ts";
import type {
  ElementVm,
  ItemTileVm,
  RarityVm,
} from "../../view-models/inventory/inventoryVm.ts";
import { RarityShapeIcon, SlotIcon } from "./gearIcons.tsx";
import { ElementMark } from "./icons.tsx";
import "../styles/gear.css";

export function rarityStyle({ frame, inner }: RarityVm) {
  return { "--rarity": frame, "--rarity-inner": inner ?? frame };
}

export function RarityBadge({ rarity }: { rarity: RarityVm }) {
  return (
    <span
      class={`rarity-badge rarity-${rarity.id}`}
      style={rarityStyle(rarity)}
    >
      <RarityShapeIcon shape={rarity.shape} />
      <span>{rarity.label}</span>
    </span>
  );
}

export function ElementDisc({ element }: { element: ElementVm }) {
  return (
    <span
      class={`element-disc element-${element.id}`}
      role="img"
      aria-label={`Hành ${element.name}`}
      title={`Hành ${element.name}`}
    >
      <ElementMark element={element.id} />
    </span>
  );
}

export type TileItem = Pick<ItemTileVm, "slot" | "rarity"> &
  Partial<Pick<ItemTileVm, "element" | "enhance">>;

export function GearTile({ item }: { item: TileItem }) {
  return (
    <span
      class={`gear-tile rarity-${item.rarity.id}`}
      style={rarityStyle(item.rarity)}
    >
      <SlotIcon slot={item.slot} />
      <span class="rarity-disc" aria-hidden="true">
        <RarityShapeIcon shape={item.rarity.shape} />
      </span>
      {item.element && <ElementDisc element={item.element} />}
      {item.enhance !== undefined && (
        <span class="enhance-badge">+{item.enhance}</span>
      )}
    </span>
  );
}

export function EmptyTile({
  slot,
  enhance,
}: {
  slot: GearSlot;
  enhance: number;
}) {
  return (
    <span class="gear-tile empty">
      <SlotIcon slot={slot} />
      <span class="enhance-badge">+{enhance}</span>
    </span>
  );
}
