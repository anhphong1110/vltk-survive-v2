import { Screen } from "../components/Screen.tsx";
import type { SectCardVm } from "../../view-models/sectSelectVm.ts";
import type { ScreenViewProps } from "./TitleScreen.tsx";

function SectCard({ card }: { card: SectCardVm }) {
  return (
    <li
      class={`sect-card element-${card.elementId}${card.playable ? " selected" : " locked"}`}
      aria-disabled={!card.playable}
    >
      <h2>{card.name}</h2>
      <p class="sect-meta">
        {card.leader} · Hành {card.element}
      </p>
      <p>{card.style}</p>
      {card.playable ? (
        <p class="sect-skills">{card.skills.join(" · ")}</p>
      ) : (
        <p class="sect-lock">🔒 {card.lockText}</p>
      )}
    </li>
  );
}

export function SectSelectScreen({ vm, dispatch }: ScreenViewProps) {
  const cards = vm.sects ?? [];
  const playable = cards.find((card) => card.playable);
  return (
    <Screen label="Chọn phái" variant="sects">
      <h1>Chọn phái</h1>
      <ul class="sect-list">
        {cards.map((card) => (
          <SectCard key={card.sectId} card={card} />
        ))}
      </ul>
      <div class="actions">
        <button type="button" onClick={() => dispatch({ type: "back" })}>
          Quay lại
        </button>
        {playable && (
          <button
            type="button"
            data-primary
            onClick={() =>
              dispatch({ type: "chooseSect", sectId: playable.sectId })
            }
          >
            Bắt đầu · {playable.name}
          </button>
        )}
      </div>
    </Screen>
  );
}
