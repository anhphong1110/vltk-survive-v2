import { useMemo } from "preact/hooks";
import { Screen } from "../components/Screen.tsx";
import type { LevelUpCardVm } from "../../view-models/levelUpVm.ts";
import type { ScreenViewProps } from "./TitleScreen.tsx";

function Card({
  card,
  index,
  onChoose,
}: {
  card: LevelUpCardVm;
  index: number;
  onChoose: (event: MouseEvent) => void;
}) {
  return (
    <button type="button" class="level-card" onClick={onChoose}>
      <span class="level-key">{index + 1}</span>
      <span class="level-glyph" aria-hidden="true">
        {card.glyph}
      </span>
      {card.badge && <span class="level-badge">{card.badge}</span>}
      <strong>{card.name}</strong>
      <span class="level-levels">{card.levels}</span>
      <span class="level-tags">{card.tags.join(" · ")}</span>
      {card.details.map((line) => (
        <span key={line} class="level-detail">
          {line}
        </span>
      ))}
    </button>
  );
}

const POINTER_GUARD_MS = 250;

export function LevelUpScreen({ vm, dispatch }: ScreenViewProps) {
  const offer = vm.levelUp;
  const offerKey = offer?.cards.map((card) => card.key + card.levels).join();
  const openedAt = useMemo(() => performance.now(), [offerKey]);
  if (!offer) return null;
  const choose = (index: number, event: MouseEvent) => {
    const fromPointer = event.detail > 0;
    if (fromPointer && performance.now() - openedAt < POINTER_GUARD_MS) return;
    dispatch({ type: "chooseLevelUp", index });
  };
  return (
    <Screen label={offer.title} variant="level" initialFocus="panel">
      <h1>
        {offer.title} <small>Cấp {offer.level}</small>
      </h1>
      <div class="level-cards">
        {offer.cards.map((card, index) => (
          <Card
            key={card.key}
            card={card}
            index={index}
            onChoose={(event) => choose(index, event)}
          />
        ))}
      </div>
      {!vm.touch && <p class="hint">Phím 1 / 2 / 3 để chọn · Esc tạm dừng</p>}
    </Screen>
  );
}
