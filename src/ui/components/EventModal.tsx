import { useEffect, useRef } from "preact/hooks";
import type {
  EventOfferVm,
  EventOptionVm,
  HpCostVm,
} from "../../view-models/journey/eventVm.ts";
import type { EventResultVm } from "../../view-models/journey/eventResultVm.ts";
import type { ScreenViewProps } from "../screens/TitleScreen.tsx";
import { moveChoiceFocus } from "./arrowNav.ts";
import { NodeIcon } from "./nodeIcons.tsx";
import { ResultRow } from "./ResultRow.tsx";
import { Screen } from "./Screen.tsx";
import { Vitals } from "./Vitals.tsx";
import "../styles/journey.css";

type Dispatch = ScreenViewProps["dispatch"];

const OPEN_GUARD_MS = 250;

function HpPreview({
  cost,
  maxHp,
  restFollows,
}: {
  cost: HpCostVm;
  maxHp: number;
  restFollows: boolean;
}) {
  return (
    <p class="hp-preview">
      <span class="hp-bar" aria-hidden="true">
        <span style={{ width: `${cost.ratio * 100}%` }} />
        <span class="hp-lost" style={{ width: `${cost.lostRatio * 100}%` }} />
      </span>
      <span>
        còn {cost.remaining}/{maxHp} HP
      </span>
      {cost.danger && (
        <strong class="hp-warning">
          ⚠ Nguy hiểm · HP thấp
          {restFollows
            ? " · có Nghỉ dưỡng sau đó"
            : " · không có Nghỉ dưỡng sau đó"}
        </strong>
      )}
    </p>
  );
}

function Option({
  option,
  event,
  primary,
  onChoose,
}: {
  option: EventOptionVm;
  event: EventOfferVm;
  primary: boolean;
  onChoose: () => void;
}) {
  const reasonId = `event-reason-${option.index}`;
  const tradeId = `event-trade-${option.index}`;
  return (
    <li class="choice-card">
      <h2>{option.label}</h2>
      <div id={tradeId}>
        <p class="trade loss">
          <strong>Mất:</strong> {option.losses.length === 0 && "Không"}
          {option.losses.map((loss) => (
            <span key={loss}>↓ −{loss}</span>
          ))}
        </p>
        <p class="trade gain">
          <strong>Được:</strong>{" "}
          {option.gains.map((gain) => (
            <span key={gain}>↑ +{gain}</span>
          ))}
        </p>
        {option.hpCost && (
          <HpPreview
            cost={option.hpCost}
            maxHp={event.maxHp}
            restFollows={event.restFollows}
          />
        )}
      </div>
      {option.blocked && (
        <p class="choice-blocked" id={reasonId}>
          {option.blocked}
        </p>
      )}
      <button
        type="button"
        class="choice-button"
        data-primary={primary ? true : undefined}
        aria-disabled={option.blocked !== null}
        aria-label={`Chọn: ${option.label}`}
        aria-describedby={option.blocked ? `${tradeId} ${reasonId}` : tradeId}
        onClick={() => {
          if (option.blocked === null) onChoose();
        }}
      >
        {option.goldCost > 0 ? `Chọn · ${option.goldCost}g` : "Chọn"}
      </button>
    </li>
  );
}

function Offer({
  event,
  dispatch,
}: {
  event: EventOfferVm;
  dispatch: Dispatch;
}) {
  const primary = event.options.find((option) => option.blocked === null);
  return (
    <>
      <p class="event-story">
        {event.description.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>
      <Vitals vitals={event} />
      <div
        onKeyDown={(key) =>
          moveChoiceFocus(key, ".choice-button")
        }
      >
        <ul class="choice-list">
          {event.options.map((option) => (
            <Option
              key={option.index}
              option={option}
              event={event}
              primary={option === primary}
              onChoose={() =>
                dispatch({ type: "chooseEvent", optionIndex: option.index })
              }
            />
          ))}
        </ul>
        <button
          type="button"
          class="choice-button decline"
          data-primary={primary ? undefined : true}
          onClick={() => dispatch({ type: "declineEvent" })}
        >
          Từ chối · Rời đi không mất gì
        </button>
      </div>
    </>
  );
}

function Result({
  result,
  dispatch,
}: {
  result: EventResultVm;
  dispatch: Dispatch;
}) {
  const openedAt = useRef(performance.now());
  useEffect(() => {
    openedAt.current = performance.now();
  }, [result]);
  const proceed = () => {
    if (performance.now() - openedAt.current < OPEN_GUARD_MS) return;
    dispatch({ type: "continueEvent" });
  };
  return (
    <>
      <Vitals vitals={result} />
      <ul class="result-list" aria-label="Kết quả">
        {result.rows.map((row, index) => (
          <ResultRow key={index} row={row} />
        ))}
      </ul>
      <button
        type="button"
        class="choice-button"
        data-primary
        onKeyDown={(key) => moveChoiceFocus(key, ".choice-button")}
        onClick={proceed}
      >
        Tiếp tục
      </button>
    </>
  );
}

export function EventModal({ vm, dispatch }: ScreenViewProps) {
  const event = vm.event;
  if (!event) return null;
  return (
    <Screen label={event.title} variant="event" noBack>
      <h1>
        <NodeIcon id="event" /> {event.title}
      </h1>
      {event.kind === "offer" ? (
        <Offer key="offer" event={event} dispatch={dispatch} />
      ) : (
        <Result key="result" result={event} dispatch={dispatch} />
      )}
    </Screen>
  );
}
