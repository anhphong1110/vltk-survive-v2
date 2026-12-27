import { GEAR_SELL_RATE } from "../../contracts/economy.ts";
import { percentText } from "../../view-models/inventory/inventoryVm.ts";
import type {
  SellEntryVm,
  ShopGearCardVm,
  ShopGemCardVm,
  ShopLockedCardVm,
} from "../../view-models/shop/shopForgeVm.ts";
import { ConfirmAction } from "../components/ConfirmAction.tsx";
import { GearButton } from "../components/GearButton.tsx";
import {
  ElementDisc,
  GearTile,
  RarityBadge,
} from "../components/GearTile.tsx";
import { PriceButton } from "../components/PriceButton.tsx";
import type { useItemSheet } from "../components/useItemSheet.ts";

type Sheet = ReturnType<typeof useItemSheet>;

const RESALE_RATE = percentText(GEAR_SELL_RATE);
const RISKY_RARITIES = new Set(["rare", "legendary"]);

function ItemSummary({
  item,
  sheet,
  sold = false,
}: {
  item: SellEntryVm["item"];
  sheet: Sheet;
  sold?: boolean;
}) {
  const id = item.instanceId;
  return (
    <>
      {sold ? (
        <span class="shelf-still">
          <GearTile item={item} />
          <RarityBadge rarity={item.rarity} />
        </span>
      ) : (
        <GearButton
          item={item}
          caption={item.slotLabel}
          selected={sheet.pinnedId === id}
          onOpen={(opener) => sheet.open(id, opener)}
          onPeek={(on, next) => sheet.peek(on ? id : null, next)}
        />
      )}
      <strong>{item.name}</strong>
      <span class="tip-muted">
        {item.slotLabel} · Hành {item.element.name}
      </span>
    </>
  );
}

export function GearCard({
  card,
  sheet,
  onBuy,
}: {
  card: ShopGearCardVm;
  sheet: Sheet;
  onBuy: () => void;
}) {
  return (
    <li class="shelf-card">
      <ItemSummary item={card.item} sheet={sheet} sold={card.sold} />
      <span class="tip-muted">
        Bán lại {card.item.resale} vàng ({RESALE_RATE})
      </span>
      <PriceButton
        label="Mua"
        price={card.buy.price}
        blocked={card.buy.blocked}
        onClick={onBuy}
      />
    </li>
  );
}

export function GemCard({
  card,
  onBuy,
}: {
  card: ShopGemCardVm;
  onBuy: () => void;
}) {
  return (
    <li class="shelf-card">
      <span class="gem-mark">
        <ElementDisc element={card.element} />
      </span>
      <strong>{card.name}</strong>
      <span class="tip-muted">{card.effect}</span>
      <PriceButton
        label="Mua"
        price={card.buy.price}
        blocked={card.buy.blocked}
        onClick={onBuy}
      />
    </li>
  );
}

export function LockedCard({ card }: { card: ShopLockedCardVm }) {
  return (
    <li class="shelf-card locked">
      <span class="lock-mark" aria-hidden="true">
        🔒
      </span>
      <RarityBadge rarity={card.rarity} />
      <strong>{card.reason}</strong>
      <span class="tip-muted">
        Bán lại {card.resale} vàng ({RESALE_RATE})
      </span>
    </li>
  );
}

export function SellAction({
  entry,
  onSell,
}: {
  entry: SellEntryVm;
  onSell: () => void;
}) {
  const risky =
    entry.warning !== null || RISKY_RARITIES.has(entry.item.rarity.id);
  return (
    <div class="sell-action">
      {entry.warning && <p class="tip-warning">⚠ {entry.warning}</p>}
      {entry.blocked && <p class="tip-muted">{entry.blocked}</p>}
      <ConfirmAction
        label={`Bán +${entry.refund} vàng (${RESALE_RATE})`}
        confirmLabel="Xác nhận bán"
        blocked={entry.blocked}
        risky={risky}
        onConfirm={onSell}
      />
    </div>
  );
}

export function SellCard({
  entry,
  sheet,
  onSell,
}: {
  entry: SellEntryVm;
  sheet: Sheet;
  onSell: () => void;
}) {
  return (
    <li class="shelf-card">
      <ItemSummary item={entry.item} sheet={sheet} />
      <SellAction entry={entry} onSell={onSell} />
    </li>
  );
}
