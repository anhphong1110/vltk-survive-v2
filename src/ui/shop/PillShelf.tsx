import type { PotionId } from "../../contracts/economy.ts";
import type {
  PillCardVm,
  ShopVm,
} from "../../view-models/shop/shopForgeVm.ts";
import { moveArrowFocus } from "../components/arrowNav.ts";
import { PriceButton } from "../components/PriceButton.tsx";
import { StatsPanel } from "../inventory/StatsPanel.tsx";

function PillCard({ pill, onBuy }: { pill: PillCardVm; onBuy: () => void }) {
  return (
    <li class="pill-card">
      <h3>{pill.name}</h3>
      <span class="tip-muted">{pill.effect}</span>
      <span class="pill-step">
        {pill.statLabel}: {pill.before}
        {pill.after !== null && (
          <>
            {" → "}
            <strong>{pill.after}</strong>
          </>
        )}
      </span>
      <span>{pill.bought}</span>
      <span class="tip-muted">Giá {pill.priceGrowth}</span>
      <PriceButton
        label="Mua"
        price={pill.buy.price}
        blocked={pill.buy.blocked}
        onClick={onBuy}
      />
    </li>
  );
}

export function PillShelf({
  shop,
  onBuy,
}: {
  shop: ShopVm;
  onBuy: (potionId: PotionId) => void;
}) {
  return (
    <div class="pill-layout">
      <ul
        class="pill-grid"
        aria-label="Đan Dược"
        onKeyDown={(event) => moveArrowFocus(event, "button")}
      >
        {shop.pills.map((pill) => (
          <PillCard
            key={pill.potionId}
            pill={pill}
            onBuy={() => onBuy(pill.potionId)}
          />
        ))}
      </ul>
      <StatsPanel stats={shop.stats} />
    </div>
  );
}
