import type { ResultRowVm } from "../../view-models/journey/eventResultVm.ts";
import type { ItemDetailVm } from "../../view-models/inventoryVm.ts";
import { ElementDisc, GearTile, RarityBadge } from "./GearTile.tsx";
import { LegendaryBlock } from "./LegendaryBlock.tsx";
import { SetStatus, Sockets, Stats } from "./Tooltip.tsx";
import "../styles/inventory.css";

function GearResult({ item }: { item: ItemDetailVm }) {
  return (
    <>
      <div class="result-head">
        <GearTile item={item} />
        <div>
          <strong>{item.name}</strong>
          <RarityBadge rarity={item.rarity} />
          <span class="tip-muted">
            Hành {item.element.name} · {item.slotLabel} · Vào Túi đồ
          </span>
        </div>
      </div>
      {item.legendary && <LegendaryBlock block={item.legendary} />}
      <Stats item={item} />
      <Sockets item={item} />
      {item.set && <SetStatus set={item.set} />}
    </>
  );
}

export function ResultRow({ row }: { row: ResultRowVm }) {
  switch (row.kind) {
    case "gear":
      return (
        <li class="result-card">
          <GearResult item={row.item} />
        </li>
      );
    case "gem":
      return (
        <li class="result-card result-head">
          <ElementDisc element={row.element} />
          <div>
            <strong>{row.name}</strong>
            <span>Hành {row.element.name}</span>
            <span class="tip-muted">{row.effect}</span>
          </div>
        </li>
      );
    case "manual":
      return (
        <li class="result-card">
          <strong>Bí Kíp {row.name}</strong>
          {row.effects.map((effect) => (
            <span key={effect} class="tip-muted">
              {effect}
            </span>
          ))}
        </li>
      );
    case "text":
      return <li class="result-card">{row.text}</li>;
  }
}
