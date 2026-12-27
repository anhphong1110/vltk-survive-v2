import { useState } from "preact/hooks";
import {
  visibleRuns,
  type HistoryCardVm,
} from "../../view-models/historyVm.ts";
import { GearButton } from "../components/GearButton.tsx";
import { Screen } from "../components/Screen.tsx";
import { ItemTooltip } from "../components/Tooltip.tsx";
import { useItemSheet } from "../components/useItemSheet.ts";
import { MenuLinks } from "../report/MenuLinks.tsx";
import { SkillList, StageList } from "../report/RunLists.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";
import "../styles/inventory.css";
import "../styles/t30.css";

interface CardProps {
  readonly run: HistoryCardVm;
  readonly expanded: boolean;
  readonly selectedId: number | null;
  readonly onToggle: () => void;
  readonly onOpen: (instanceId: number, opener: HTMLElement) => void;
}

function RunCard({ run, expanded, selectedId, onToggle, onOpen }: CardProps) {
  const result = run.victory ? "Thắng" : "Bại";
  return (
    <li
      class="history-card"
      onClick={(event) => {
        if (!(event.target as Element).closest("button")) onToggle();
      }}
    >
      <button
        type="button"
        class="history-head"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <strong class={run.victory ? "victory" : "defeat"}>{result}</strong>
        <span>{run.sectName}</span>
        <span class="report-numbers">
          Ải {run.stage} · {run.times.total} · Seed {run.seed}
        </span>
      </button>
      {run.gear.length > 0 && (
        <div class="history-gear">
          {run.gear.map((item) => (
            <GearButton
              key={item.instanceId}
              item={item}
              selected={item.instanceId === selectedId}
              onOpen={(opener) => onOpen(item.instanceId, opener)}
            />
          ))}
        </div>
      )}
      {expanded && (
        <div class="history-details">
          <h3>Kỹ năng</h3>
          <SkillList skills={run.skills} />
          <h3>Thời gian từng ải</h3>
          <StageList times={run.times} />
        </div>
      )}
    </li>
  );
}

export function HistoryScreen({ vm, dispatch }: ScreenViewProps) {
  const [victoryOnly, setVictoryOnly] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const sheet = useItemSheet(false);
  const history = vm.history;
  if (!history) return null;
  const runs = visibleRuns(history, victoryOnly);
  const shown = runs
    .find((run) => run.id === opened)
    ?.gear.find((item) => item.instanceId === sheet.pinnedId);
  return (
    <Screen label="Lịch sử" variant="history" initialFocus="history">
      <div ref={sheet.root} class="report">
        <h1>Lịch sử</h1>
        <label class="setting">
          <span>Chỉ ván Thắng</span>
          <input
            type="checkbox"
            data-primary
            checked={victoryOnly}
            onChange={(event) => {
              sheet.reset();
              setVictoryOnly(event.currentTarget.checked);
            }}
          />
        </label>
        {history.runs.length === 0 && (
          <p class="hint">Chưa có ván nào được ghi lại.</p>
        )}
        {history.runs.length > 0 && runs.length === 0 && (
          <p class="hint">Chưa có ván thắng nào.</p>
        )}
        <ul class="history-list">
          {runs.map((run) => (
            <RunCard
              key={run.id}
              run={run}
              expanded={expanded === run.id}
              selectedId={opened === run.id ? sheet.pinnedId : null}
              onToggle={() =>
                setExpanded(expanded === run.id ? null : run.id)
              }
              onOpen={(instanceId, opener) => {
                setOpened(run.id);
                sheet.open(instanceId, opener);
              }}
            />
          ))}
        </ul>
        <div class="actions">
          <button
            type="button"
            data-primary
            onClick={() => dispatch({ type: "back" })}
          >
            Quay lại
          </button>
          <MenuLinks dispatch={dispatch} current="history" />
        </div>
        <div class="sheet-layer" ref={sheet.side}>
          {shown && (
            <ItemTooltip
              item={shown}
              pinned
              modal={sheet.modal}
              onClose={sheet.close}
            />
          )}
        </div>
      </div>
    </Screen>
  );
}
