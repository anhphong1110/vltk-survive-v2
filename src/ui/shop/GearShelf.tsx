import type { AppAction } from "../../view-models/app/appModel.ts";
import type {
  SellEntryVm,
  ShopCardVm,
  ShopGearCardVm,
  ShopVm,
} from "../../view-models/shop/shopForgeVm.ts";
import { moveArrowFocus } from "../components/arrowNav.ts";
import { PriceButton } from "../components/PriceButton.tsx";
import { ItemTooltip } from "../components/Tooltip.tsx";
import { useItemSheet } from "../components/useItemSheet.ts";
import {
  GearCard,
  GemCard,
  LockedCard,
  SellAction,
  SellCard,
} from "./ShelfCards.tsx";

type Shown =
  | { readonly kind: "bag"; readonly entry: SellEntryVm }
  | { readonly kind: "offer"; readonly card: ShopGearCardVm };

function findShown(shop: ShopVm, id: number | null): Shown | null {
  const entry = shop.bag.find((bag) => bag.item.instanceId === id);
  if (entry) return { kind: "bag", entry };
  const card = shop.cards.find(
    (offer): offer is ShopGearCardVm =>
      offer.kind === "gear" && !offer.sold && offer.item.instanceId === id,
  );
  return card ? { kind: "offer", card } : null;
}

export function GearShelf({
  shop,
  dispatch,
}: {
  shop: ShopVm;
  dispatch: (action: AppAction) => void;
}) {
  const sheet = useItemSheet();
  const shown = findShown(shop, sheet.shownId);
  const item =
    shown?.kind === "bag" ? shown.entry.item : (shown?.card.item ?? null);
  const buy = (index: number) => dispatch({ type: "buyOffer", index });
  const sell = (instanceId: number) =>
    dispatch({ type: "sellGear", instanceId });

  const offerCard = (card: ShopCardVm) => {
    if (card.kind === "locked") return <LockedCard key="locked" card={card} />;
    const key = `${card.kind}-${card.index}`;
    return card.kind === "gem" ? (
      <GemCard key={key} card={card} onBuy={() => buy(card.index)} />
    ) : (
      <GearCard
        key={key}
        card={card}
        sheet={sheet}
        onBuy={() => buy(card.index)}
      />
    );
  };

  return (
    <div class="shop-layout" ref={sheet.root}>
      <div class="shop-main">
        <section aria-label="Hàng trong tiệm">
          <ul
            class="shelf-grid"
            onKeyDown={(event) => moveArrowFocus(event, "button")}
          >
            {shop.cards.map(offerCard)}
          </ul>
        </section>
        <section aria-label="Bán đồ trong túi">
          <h2>Bán đồ trong túi ({shop.bag.length})</h2>
          {shop.bag.length === 0 ? (
            <p class="hint">Chưa có trang bị chưa mặc.</p>
          ) : (
            <ul
              class="shelf-grid"
              onKeyDown={(event) => moveArrowFocus(event, "button")}
            >
              {shop.bag.map((entry) => (
                <SellCard
                  key={entry.item.instanceId}
                  entry={entry}
                  sheet={sheet}
                  onSell={() => sell(entry.item.instanceId)}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
      <div class="shop-side" ref={sheet.side} onFocusCapture={sheet.pinPeeked}>
        {!item && (
          <p class="hint side-hint">
            Chọn hoặc rê vào một món để xem chi tiết.
          </p>
        )}
        {shown && item && (
          <ItemTooltip
            key={item.instanceId}
            item={item}
            pinned={sheet.pinnedId !== null}
            modal={sheet.modal}
            onClose={sheet.close}
          >
            {shown.kind === "offer" ? (
              <PriceButton
                label="Mua"
                price={shown.card.buy.price}
                blocked={shown.card.buy.blocked}
                onClick={() => {
                  sheet.close();
                  buy(shown.card.index);
                }}
              />
            ) : (
              <SellAction
                entry={shown.entry}
                onSell={() => {
                  sheet.close();
                  sell(item.instanceId);
                }}
              />
            )}
          </ItemTooltip>
        )}
      </div>
    </div>
  );
}
