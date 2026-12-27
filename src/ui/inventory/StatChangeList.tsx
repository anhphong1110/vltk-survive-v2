import type { StatChangeVm } from "../../view-models/inventory/swapVm.ts";

function TrendArrow({ trend }: { trend: "up" | "down" }) {
  return (
    <span
      class={`trend ${trend}`}
      role="img"
      aria-label={trend === "up" ? "tăng" : "giảm"}
    >
      {trend === "up" ? " ▲" : " ▼"}
    </span>
  );
}

export function StatChangeList({
  changes,
}: {
  changes: readonly StatChangeVm[];
}) {
  if (changes.length === 0) return null;
  return (
    <ul class="tip-list">
      {changes.map((change) => (
        <li key={change.label}>
          <span>{change.label}</span>
          <span>
            {change.from} → {change.to}
            {change.trend && <TrendArrow trend={change.trend} />}
          </span>
        </li>
      ))}
    </ul>
  );
}
