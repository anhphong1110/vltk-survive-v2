import { moveArrowFocus } from "../components/arrowNav.ts";
import { ElementMark } from "../components/icons.tsx";
import { Screen } from "../components/Screen.tsx";
import type { SectId } from "../../contracts/skills.ts";
import type { SectCardVm } from "../../view-models/sectSelectVm.ts";
import type { ScreenViewProps } from "./TitleScreen.tsx";

function SectCard({
  card,
  onChoose,
}: {
  card: SectCardVm;
  onChoose: (sectId: SectId) => void;
}) {
  return (
    <li
      class={`sect-card element-${card.elementId}${card.playable ? " selected" : " locked"}`}
      aria-disabled={!card.playable}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.code !== "Enter" && event.code !== "Space") return;
        event.preventDefault();
        if (card.playable && !event.repeat) onChoose(card.sectId);
      }}
    >
      <div class="sect-portrait" aria-hidden="true">
        <ElementMark element={card.elementId} />
      </div>
      <h2>{card.name}</h2>
      <p class="sect-meta">
        <ElementMark element={card.elementId} /> {card.leader} · Hành{" "}
        {card.element}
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
  const choose = (sectId: SectId) => dispatch({ type: "chooseSect", sectId });
  return (
    <Screen label="Chọn phái" variant="sects">
      <h1>Chọn phái</h1>
      <div onKeyDown={(event) => moveArrowFocus(event, ".sect-card")}>
        <ul class="sect-list">
          {cards.map((card) => (
            <SectCard key={card.sectId} card={card} onChoose={choose} />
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
              onClick={() => choose(playable.sectId)}
            >
              Bắt đầu · {playable.name}
            </button>
          )}
        </div>
      </div>
    </Screen>
  );
}
