import type { StatsVm } from "../../view-models/inventory/inventoryVm.ts";

export function StatsPanel({ stats }: { stats: StatsVm }) {
  return (
    <section class="stats-panel" aria-label="Chỉ số tổng">
      <h2>Chỉ số tổng</h2>
      <ul class="tip-list stats-totals">
        {stats.totals.map((row) => (
          <li key={row.label}>
            <span>{row.label}</span>
            <strong>{row.value}</strong>
          </li>
        ))}
      </ul>
      {stats.sources.map((source) => (
        <section key={source.id} class="stat-source" data-source={source.id}>
          <h3>{source.label}</h3>
          <ul class="tip-list">
            {source.rows.map((row) => (
              <li key={row.label}>
                <span>{row.label}</span>
                <span>{row.value}</span>
              </li>
            ))}
            {source.notes.map((note) => (
              <li key={note} class="tip-wrap tip-muted">
                {note}
              </li>
            ))}
            {source.rows.length + source.notes.length === 0 && (
              <li class="tip-muted">—</li>
            )}
          </ul>
        </section>
      ))}
    </section>
  );
}
