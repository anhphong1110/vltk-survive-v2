import type { EnhanceRowVm } from "../../view-models/shop/shopForgeVm.ts";
import { moveArrowFocus } from "../components/arrowNav.ts";
import { EmptyTile, GearTile } from "../components/GearTile.tsx";
import { PriceButton } from "../components/PriceButton.tsx";
import type { ForgeTabProps } from "./forgeProps.ts";

function SlotPick({
  row,
  selected,
  onSelect,
}: {
  row: EnhanceRowVm;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        class="slot-pick"
        aria-pressed={selected}
        aria-label={`${row.slotLabel} +${row.level}${row.resonant ? ", cộng hưởng đang bật" : ""}`}
        onClick={onSelect}
      >
        {row.item ? (
          <GearTile item={row.item} />
        ) : (
          <EmptyTile slot={row.slot} enhance={row.level} />
        )}
        <span>
          {row.slotLabel}
          {row.resonant && " ✦"}
        </span>
      </button>
    </li>
  );
}

function EnhanceDetail({
  row,
  onEnhance,
}: {
  row: EnhanceRowVm;
  onEnhance: () => void;
}) {
  const next = row.nextLevel === null ? "" : ` → +${row.nextLevel}`;
  return (
    <section class="bench-result" aria-label={`Cường hóa ${row.slotLabel}`}>
      <h2>
        {row.slotLabel}: +{row.level}
        {next}
      </h2>
      <p class="tip-muted">
        {row.item
          ? row.item.name
          : "Ô đang trống, cấp vẫn giữ cho món mặc sau"}
      </p>
      <p>{row.bonus}</p>
      {row.gains.length > 0 && (
        <ul class="tip-list">
          {row.gains.map((gain) => (
            <li key={gain.label}>
              <span>{gain.label}</span>
              <span>
                {gain.from} → <strong>{gain.to}</strong>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p class={row.resonant ? "milestone" : "tip-muted"}>{row.milestone}</p>
      <PriceButton
        label="Cường hóa"
        price={row.buy.price}
        blocked={row.buy.blocked}
        onClick={onEnhance}
      />
    </section>
  );
}

export function EnhanceTab({ forge, dispatch }: ForgeTabProps) {
  const row =
    forge.enhance.find((entry) => entry.slot === forge.slot) ??
    forge.enhance[0];
  if (!row) return null;
  return (
    <div class="bench">
      <ul
        class="slot-list"
        aria-label="Chọn ô"
        onKeyDown={(event) => moveArrowFocus(event, "button")}
      >
        {forge.enhance.map((entry) => (
          <SlotPick
            key={entry.slot}
            row={entry}
            selected={entry.slot === row.slot}
            onSelect={() =>
              dispatch({
                type: "selectForge",
                patch: { slot: entry.slot, instanceId: null },
              })
            }
          />
        ))}
      </ul>
      <EnhanceDetail
        row={row}
        onEnhance={() => dispatch({ type: "enhanceSlot", slot: row.slot })}
      />
    </div>
  );
}
