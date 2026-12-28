import { useState } from "preact/hooks";
import { CampHeader } from "../components/CampHeader.tsx";
import { PriceButton } from "../components/PriceButton.tsx";
import { Screen } from "../components/Screen.tsx";
import { SkillTreeButton } from "../components/SkillTreeButton.tsx";
import { Tabs } from "../components/Tabs.tsx";
import { GearShelf } from "../shop/GearShelf.tsx";
import { PillShelf } from "../shop/PillShelf.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";
import "../styles/inventory.css";
import "../styles/shopForge.css";
import "../styles/shop.css";

type ShopTab = "gear" | "pills";

const SHOP_TABS = [
  { id: "gear", label: "Trang bị & Ngọc" },
  { id: "pills", label: "Chỉ số (Đan Dược)" },
] as const;

export function ShopScreen({ vm, dispatch }: ScreenViewProps) {
  const shop = vm.shop;
  const [tab, setTab] = useState<ShopTab>("gear");
  if (!shop) return null;
  return (
    <Screen label="Tiệm" variant="shop" initialFocus="tab">
      <CampHeader
        title="Tiệm"
        subtitle={`Đã dọn sạch ải ${shop.clearedStage}`}
        gold={shop.gold}
        dispatch={dispatch}
      >
        <PriceButton
          label="Đổi hàng"
          secondary
          price={shop.reroll.price}
          blocked={shop.reroll.blocked}
          onClick={() => dispatch({ type: "rerollShop" })}
        />
      </CampHeader>
      <div class="camp-body">
        <Tabs
          label="Mục trong tiệm"
          tabs={SHOP_TABS}
          active={tab}
          onSelect={setTab}
        >
          {tab === "gear" ? (
            <GearShelf shop={shop} dispatch={dispatch} />
          ) : (
            <PillShelf
              shop={shop}
              onBuy={(potionId) =>
                dispatch({ type: "buyPotion", potionId })
              }
            />
          )}
        </Tabs>
      </div>
      <footer class="actions camp-footer">
        <button type="button" onClick={() => dispatch({ type: "enterForge" })}>
          Lò Rèn
        </button>
        <SkillTreeButton points={vm.skillPoints} dispatch={dispatch} />
        <button
          type="button"
          class="cta"
          data-primary
          onClick={() => dispatch({ type: "nextWave" })}
        >
          Vào ải {shop.nextStage}
        </button>
      </footer>
    </Screen>
  );
}
