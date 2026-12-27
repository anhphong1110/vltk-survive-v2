import type { RunEvent } from "../../contracts/commands.ts";
import type { ManualId } from "../../contracts/index.ts";
import { MANUAL_SPECS } from "../../data/gear/manuals.ts";
import { POTION_CATALOG } from "../../data/gear/potions.ts";
import type { Run } from "../../sim/run.ts";
import { effectText } from "../shared/effectText.ts";
import { SLOT_LABELS } from "../shared/gearLabels.ts";
import { itemDetail, type ItemDetailVm } from "../inventory/itemVm.ts";
import { TAG_NAMES } from "../shared/labels.ts";
import { gemLabel } from "../shop/shelfVm.ts";
import { maxHpDelta, vitalsVm, type VitalsVm } from "./vitalsVm.ts";

export type ResultRowVm =
  | { readonly kind: "gear"; readonly item: ItemDetailVm }
  | ({ readonly kind: "gem" } & ReturnType<typeof gemLabel>)
  | {
      readonly kind: "manual";
      readonly name: string;
      readonly effects: readonly string[];
    }
  | { readonly kind: "text"; readonly text: string };

export interface EventResultVm extends VitalsVm {
  readonly kind: "result";
  readonly title: string;
  readonly rows: readonly ResultRowVm[];
}

function textRow(text: string): ResultRowVm {
  return { kind: "text", text };
}

function manualRow(manualId: ManualId): ResultRowVm {
  const manual = MANUAL_SPECS.find((spec) => spec.id === manualId)!;
  return {
    kind: "manual",
    name: manual.name,
    effects: [
      ...manual.requiredTags.map((tag) => `Dành cho chiêu ${TAG_NAMES[tag]}`),
      ...manual.effects.map(effectText).filter((text) => text !== ""),
    ],
  };
}

function resultRow(run: Run, event: RunEvent): ResultRowVm | null {
  switch (event.type) {
    case "gearAcquired": {
      const { inventory, hero, wave } = run;
      const item = itemDetail(event.gear, { inventory, hero, wave });
      return { kind: "gear", item };
    }
    case "gemAcquired":
      return { kind: "gem", ...gemLabel(event.gemId) };
    case "manualLearned":
      return manualRow(event.manualId);
    case "goldChanged":
      return event.delta > 0 ? textRow(`Nhận ${event.delta} vàng`) : null;
    case "slotEnhanced":
      return textRow(`Ô ${SLOT_LABELS[event.slot]} lên +${event.level}`);
    case "heroHealed":
      return textRow(`Hồi ${Math.round(event.amount)} HP`);
    case "maxHpRaised":
      return textRow(`+${-maxHpDelta(run, -event.amount)} Max HP vĩnh viễn`);
    case "potionGranted": {
      const potion = POTION_CATALOG.find(({ id }) => id === event.potionId)!;
      return textRow(`Nhận ${potion.name} (đang có ${event.count})`);
    }
    default:
      return null;
  }
}

export function eventResultVm(
  run: Run,
  title: string,
  events: readonly RunEvent[],
): EventResultVm | null {
  if (events.some((event) => event.type === "leveledUp")) return null;
  const rows = events.flatMap((event) => resultRow(run, event) ?? []);
  if (rows.length === 0) return null;
  return { ...vitalsVm(run), kind: "result", title, rows };
}
