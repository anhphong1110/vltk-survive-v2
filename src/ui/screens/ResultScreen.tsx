import { useState } from "preact/hooks";
import { Screen } from "../components/Screen.tsx";
import { ItemTooltip } from "../components/Tooltip.tsx";
import { useItemSheet } from "../components/useItemSheet.ts";
import { MenuLinks } from "../report/MenuLinks.tsx";
import { ResultBuild } from "../report/ResultBuild.tsx";
import { ResultStats } from "../report/ResultStats.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";
import "../styles/inventory.css";
import "../styles/t30.css";

function SeedRow({ seed, summary }: { seed: number; summary: string }) {
  const [status, setStatus] = useState("");
  const copy = () => {
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(summary))
      .then(
        () => setStatus("Đã sao chép"),
        () => setStatus("Không sao chép được"),
      );
  };
  return (
    <div class="seed-row">
      <span class="report-numbers">Seed {seed}</span>
      <button type="button" onClick={copy}>
        Sao chép seed & build
      </button>
      <span role="status">{status}</span>
    </div>
  );
}

export function ResultScreen({ vm, dispatch }: ScreenViewProps) {
  const sheet = useItemSheet(false);
  const result = vm.result;
  if (!result) return null;
  const title = result.victory ? "Chiến thắng!" : "Bại trận";
  const shown = result.gearGroups
    .flatMap((group) => group.items)
    .find((item) => item.instanceId === sheet.pinnedId);
  return (
    <Screen label={title} variant="result" initialFocus="panel">
      <div ref={sheet.root} class="report">
        <h1 class={result.victory ? "victory" : "defeat"}>{title}</h1>
        <p>
          {result.sectName} · Ải {result.stage}/{result.stageCount} ·{" "}
          {result.zone}
        </p>
        <p class="result-summary">
          <span>Cấp {result.level}</span>
          <span>{result.gold.held} vàng</span>
          {result.killedBy && <span>Hạ bởi {result.killedBy}</span>}
        </p>
        <SeedRow seed={result.seed} summary={result.summaryText} />
        <ResultStats result={result} />
        <ResultBuild
          result={result}
          selectedId={sheet.pinnedId}
          onOpen={sheet.open}
        />
        <div class="actions">
          <button type="button" onClick={() => dispatch({ type: "toTitle" })}>
            Về Title
          </button>
          <MenuLinks dispatch={dispatch} />
          <button
            type="button"
            data-primary
            onClick={() => dispatch({ type: "restart" })}
          >
            Chơi lại
          </button>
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
