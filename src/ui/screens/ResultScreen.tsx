import { GearTile, RarityBadge } from "../components/GearTile.tsx";
import { Screen } from "../components/Screen.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";

export function ResultScreen({ vm, dispatch }: ScreenViewProps) {
  const result = vm.result;
  if (!result) return null;
  const title = result.victory ? "Chiến thắng!" : "Bại trận";
  return (
    <Screen label={title} variant="result" initialFocus="panel">
      <h1 class={result.victory ? "victory" : "defeat"}>{title}</h1>
      <p>
        {result.sectName} · Ải {result.stage}/{result.stageCount} ·{" "}
        {result.zone}
      </p>
      <p class="result-summary">
        <span>Cấp {result.level}</span>
        <span>{result.gold} vàng</span>
        {result.killedBy && <span>Hạ bởi {result.killedBy}</span>}
      </p>
      <h2>Kỹ năng</h2>
      <ul class="build-list">
        {result.build.map((line) => (
          <li key={line.name}>
            <span>{line.name}</span>
            <span>Cấp {line.level}</span>
          </li>
        ))}
      </ul>
      {result.gear.length > 0 && (
        <>
          <h2>Trang bị</h2>
          <ul class="result-gear">
            {result.gear.map((item) => (
              <li key={item.instanceId}>
                <GearTile item={item} />
                <span>
                  {item.name}
                  <small>
                    {item.slotLabel}
                    {item.equipped ? " · Đang mặc" : ""}
                  </small>
                </span>
                <RarityBadge rarity={item.rarity} />
              </li>
            ))}
          </ul>
        </>
      )}
      {result.damage.length > 0 && (
        <>
          <h2>Sát thương các ải đã qua</h2>
          <ul class="build-list">
            {result.damage.map((line) => (
              <li key={line.name}>
                <span>{line.name}</span>
                <span>
                  {line.damage} · {Math.round(line.share * 100)}% · {line.dps}
                  /giây
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {result.stages.length > 0 && (
        <details>
          <summary>Thời gian từng ải</summary>
          <ul class="build-list">
            {result.stages.map((stage) => (
              <li key={stage.wave}>
                <span>Ải {stage.wave}</span>
                <span>{stage.seconds} giây</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div class="actions">
        <button type="button" onClick={() => dispatch({ type: "toTitle" })}>
          Về Title
        </button>
        <button
          type="button"
          data-primary
          onClick={() => dispatch({ type: "restart" })}
        >
          Chơi lại
        </button>
      </div>
    </Screen>
  );
}
