import type { ResultVm } from "../../view-models/resultVm.ts";
import { SkillName, StageList } from "./RunLists.tsx";

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function Times({ times }: { times: ResultVm["times"] }) {
  const { fastest, slowest, total, stages } = times;
  if (stages.length === 0) return null;
  return (
    <section>
      <h2>Thời gian</h2>
      <p class="report-numbers">
        Tổng {total}
        {fastest && slowest && (
          <>
            {" "}
            · Nhanh nhất Ải {fastest.wave} ({fastest.time}) · Chậm nhất Ải{" "}
            {slowest.wave} ({slowest.time})
          </>
        )}
      </p>
      <details>
        <summary>Thời gian từng ải</summary>
        <StageList times={times} />
      </details>
    </section>
  );
}

function SkillDamage({ lines }: { lines: ResultVm["damage"] }) {
  if (lines.length === 0) return null;
  return (
    <section>
      <h2>Sát thương theo chiêu</h2>
      <ul class="damage-bars">
        {lines.map((line) => (
          <li key={line.skillId} class={`element-${line.element.id}`}>
            <SkillName skill={line} />
            <span class="damage-track" aria-hidden="true">
              <span style={{ width: percent(line.share) }} />
            </span>
            <span class="report-numbers">
              {line.damage} · {percent(line.share)} · {line.dps}/giây
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DamageTaken({ lines }: { lines: ResultVm["damageTaken"] }) {
  return (
    <section>
      <h2>Sát thương phải nhận</h2>
      <ul class="build-list">
        {lines.map((line) => (
          <li key={line.id}>
            <span>{line.label}</span>
            <span>
              {line.damage} · {percent(line.share)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Gold({ gold }: { gold: ResultVm["gold"] }) {
  return (
    <section>
      <h2>Vàng</h2>
      <p class="result-summary">
        <span>Kiếm {gold.earned}</span>
        <span>Tiêu {gold.spent}</span>
        <span>Còn {gold.held}</span>
      </p>
      <ul class="build-list">
        {gold.sinks.map((sink) => (
          <li key={sink.id}>
            <span>{sink.label}</span>
            <span>{sink.amount}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ResultStats({ result }: { result: ResultVm }) {
  return (
    <>
      <Times times={result.times} />
      <SkillDamage lines={result.damage} />
      <DamageTaken lines={result.damageTaken} />
      <Gold gold={result.gold} />
    </>
  );
}
