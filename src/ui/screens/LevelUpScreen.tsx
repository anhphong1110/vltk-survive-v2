import { moveChoiceFocus } from "../components/arrowNav.ts";
import { LegendarySeal } from "../components/gearIcons.tsx";
import "../styles/gear.css";
import { Screen } from "../components/Screen.tsx";
import { useOpenGuard } from "../components/useOpenGuard.ts";
import type { LevelUpCardVm } from "../../view-models/journey/levelUpVm.ts";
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
    <button
      type="button"
      class={`level-card element-${card.elementId}`}
      onClick={onChoose}
    >
      <span class="level-key">{index + 1}</span>
      <span class="level-glyph" aria-hidden="true">
        {card.glyph}
      </span>
      {card.badge && <span class="level-badge">{card.badge}</span>}
      <strong>{card.name}</strong>
      <span class="level-levels">{card.levels}</span>
      <span class="level-tags">{card.tags.join(" · ")}</span>
      {card.details.map(({ text, tone }) => (
        <span key={text} class={`level-detail${tone ? ` ${tone}` : ""}`}>
          {text}
        </span>
      ))}
      {card.legendary && (
        <span class="level-legendary">
          <LegendarySeal /> {card.legendary}
        </span>
      )}
    </button>
  );
}

const MAX_CARD_COLUMNS = 3;

export function LevelUpScreen({ vm, dispatch }: ScreenViewProps) {
  const offer = vm.levelUp;
  const offerKey = offer?.cards.map((card) => card.key + card.levels).join();
  const guarded = useOpenGuard(offerKey);
  if (!offer) return null;
  const choose = (index: number) =>
    guarded(() => dispatch({ type: "chooseLevelUp", index }));
  const columns = Math.min(MAX_CARD_COLUMNS, offer.cards.length);
  return (
    <Screen label={offer.title} variant="level" initialFocus="card">
      <h1>
        {offer.title} <small>Cấp {offer.level}</small>
      </h1>
      <div
        class="level-cards"
        style={{ "--columns": columns }}
        onKeyDown={(event) => moveChoiceFocus(event, ".level-card")}
      >
        {offer.cards.map((card, index) => (
          <Card
            key={card.key}
            card={card}
            index={index}
            onChoose={() => choose(index)}
          />
        ))}
      </div>
      {!vm.touch && (
        <p class="hint">Phím 1 / 2 / 3 hoặc mũi tên + Enter · Esc tạm dừng</p>
      )}
    </Screen>
  );
}
