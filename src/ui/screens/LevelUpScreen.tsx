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
  onChoose: () => void;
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

export function LevelUpScreen({ vm, dispatch }: ScreenViewProps) {
  const offer = vm.levelUp;
  if (!offer) return null;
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
            onChoose={() => dispatch({ type: "chooseLevelUp", index })}
          />
        ))}
      </div>
      {!vm.touch && <p class="hint">Phím 1 / 2 / 3 để chọn · Esc tạm dừng</p>}
    </Screen>
  );
}
