import { useState } from "preact/hooks";
import type {
  CodexEntryVm,
  CodexTabId,
  CodexTabVm,
  CodexVm,
} from "../../view-models/codex/codexVm.ts";
import type { RecordsVm } from "../../view-models/report/recordsVm.ts";
import { GearButton } from "../components/GearButton.tsx";
import { ElementDisc } from "../components/GearTile.tsx";
import { Screen } from "../components/Screen.tsx";
import { Tabs } from "../components/Tabs.tsx";
import { TemplateTooltip } from "../components/Tooltip.tsx";
import { useItemSheet } from "../components/useItemSheet.ts";
import { MenuLinks } from "../report/MenuLinks.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";
import "../styles/shopForge.css";
import "../styles/inventory.css";
import "../styles/t30.css";

type OpenTemplate = (instanceId: number, opener: HTMLElement) => void;

function Entry({
  entry,
  onOpen,
}: {
  entry: CodexEntryVm;
  onOpen: OpenTemplate;
}) {
  const { template } = entry;
  return (
    <li class={`codex-entry${entry.seen ? "" : " unseen"}`}>
      {template && (
        <GearButton
          item={template}
          caption={template.label}
          onOpen={(opener) => onOpen(template.instanceId, opener)}
        />
      )}
      {!entry.seen && <span class="codex-silhouette" aria-hidden="true" />}
      <div class="codex-text">
        <h3>
          {entry.elements.map((element) => (
            <ElementDisc key={element.id} element={element} />
          ))}
          {entry.name}
        </h3>
        {entry.subtitle && <small>{entry.subtitle}</small>}
        {entry.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </li>
  );
}

function Records({ records }: { records: RecordsVm }) {
  return (
    <section>
      <h2>Kỷ lục</h2>
      <ul class="build-list">
        <li>
          <span>Số ván</span>
          <span>{records.runs}</span>
        </li>
        <li>
          <span>Số ván thắng</span>
          <span>{records.wins}</span>
        </li>
        <li>
          <span>Tỷ lệ thắng</span>
          <span>{Math.round(records.winRate * 100)}%</span>
        </li>
        {records.fastest.map((row) => (
          <li key={row.sectId}>
            <span>Thắng nhanh nhất · {row.sectName}</span>
            <span>{row.time ?? "—"}</span>
          </li>
        ))}
      </ul>
      <p class="hint">Tính trên lịch sử 20 ván gần nhất.</p>
    </section>
  );
}

function Affixes({ affixes }: { affixes: CodexVm["affixes"] }) {
  return (
    <section>
      <h2>Hiệu ứng Tinh anh (Affix)</h2>
      <ul class="build-list">
        {affixes.map((affix) => (
          <li key={affix.name}>
            <span>{affix.name}</span>
            <span class="build-detail">{affix.behavior}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TabContent({
  codex,
  tab,
  onOpen,
}: {
  codex: CodexVm;
  tab: CodexTabVm;
  onOpen: OpenTemplate;
}) {
  return (
    <>
      {tab.id === "events" && <Records records={codex.records} />}
      {tab.sections.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          <ul class="codex-list">
            {section.entries.map((entry) => (
              <Entry key={entry.id} entry={entry} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      ))}
      {tab.id === "hostiles" && <Affixes affixes={codex.affixes} />}
    </>
  );
}

export function CodexScreen({ vm, dispatch }: ScreenViewProps) {
  const [active, setActive] = useState<CodexTabId>("hostiles");
  const sheet = useItemSheet(false);
  const codex = vm.codex;
  if (!codex) return null;
  const tab = codex.tabs.find((item) => item.id === active)!;
  const shown = tab.sections
    .flatMap((section) => section.entries)
    .find((entry) => entry.template?.instanceId === sheet.pinnedId)?.template;
  return (
    <Screen label="Bách khoa" variant="codex" initialFocus="tab">
      <div ref={sheet.root} class="report">
        <h1>Bách khoa</h1>
        <p class="report-numbers hint">
          Đã mở {codex.seen} / {codex.total}
        </p>
        <Tabs
          label="Mục bách khoa"
          tabs={codex.tabs.map((item) => ({
            id: item.id,
            label: `${item.label} ${item.seen}/${item.total}`,
          }))}
          active={active}
          onSelect={(id) => {
            sheet.reset();
            setActive(id);
          }}
        >
          <TabContent codex={codex} tab={tab} onOpen={sheet.open} />
        </Tabs>
        <div class="actions">
          <button
            type="button"
            data-primary
            onClick={() => dispatch({ type: "back" })}
          >
            Quay lại
          </button>
          <MenuLinks dispatch={dispatch} current="codex" />
        </div>
        <div class="sheet-layer" ref={sheet.side}>
          {shown && (
            <TemplateTooltip template={shown} onClose={sheet.close} />
          )}
        </div>
      </div>
    </Screen>
  );
}
