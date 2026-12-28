import type { BossVm, HudVm } from "../../view-models/hud/hudVm.ts";
import { CoinIcon, ScrollIcon, ShieldIcon } from "../components/icons.tsx";
import { AutoAimButton } from "./AutoAimButton.tsx";
import { GearShortcut } from "./GearShortcut.tsx";
import { keepFocus } from "./keepFocus.ts";

function percentOf(value: number, max: number): string {
  const ratio = max > 0 ? value / max : 0;
  return `${100 * Math.min(1, Math.max(0, ratio))}%`;
}

function Meter({
  kind,
  label,
  value,
  max,
  trail = false,
}: {
  kind: string;
  label: string;
  value: number;
  max: number;
  trail?: boolean;
}) {
  const width = percentOf(value, max);
  return (
    <div
      class={`meter meter-${kind}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
    >
      {trail && <span class="meter-trail" style={{ width }} />}
      <span style={{ width }} />
    </div>
  );
}

function Vitals({ hud }: { hud: Readonly<HudVm> }) {
  return (
    <div class="hud-vitals">
      <div>
        ♥ {hud.hp}/{hud.maxHp}
      </div>
      <Meter kind="hp" label="Máu" value={hud.hp} max={hud.maxHp} trail />
      <Meter kind="shield" label="Khiên" value={hud.shield} max={hud.maxHp} />
      <div class="hud-vitals-foot">
        <span>Cấp {hud.level}</span>
        <span class="hud-gold" aria-label={`${hud.gold} vàng`}>
          <CoinIcon />
          {hud.gold}
        </span>
        {hud.shield > 0 && (
          <span class="hud-shield">
            <ShieldIcon />+{hud.shield}
          </span>
        )}
      </div>
    </div>
  );
}

function StageSegments({ hud }: { hud: Readonly<HudVm> }) {
  const done = hud.stageCleared ? hud.subWaveCount : hud.subWave - 1;
  return (
    <div
      class="hud-segments"
      role="progressbar"
      aria-label="Tiến độ đợt"
      aria-valuemin={0}
      aria-valuemax={hud.subWaveCount}
      aria-valuenow={hud.subWave}
    >
      {Array.from({ length: hud.subWaveCount }, (_, index) => (
        <span
          key={index}
          class={
            index < done ? "done" : index === done ? "current" : undefined
          }
        />
      ))}
    </div>
  );
}

function Progress({ hud }: { hud: Readonly<HudVm> }) {
  return (
    <div class="hud-progress">
      <div class="hud-stage">
        Ải {hud.stage}/{hud.stageCount} ·{" "}
        <span
          class={`hud-wave-label${hud.bossStage ? " hud-boss-stage" : ""}`}
        >
          {hud.waveLabel}
        </span>
      </div>
      {hud.bossStage ? (
        <Meter kind="wave" label="Tiến độ ải" value={hud.waveRatio} max={1} />
      ) : (
        <StageSegments hud={hud} />
      )}
      {hud.remainingLabel ? (
        <div class={`hud-remaining${hud.stageCleared ? " cleared" : ""}`}>
          {hud.remainingLabel}
        </div>
      ) : (
        <div class="hud-zone">{hud.zone}</div>
      )}
    </div>
  );
}

function BossBar({ boss }: { boss: Readonly<BossVm> }) {
  return (
    <div class="hud-boss">
      <div class="hud-boss-label">
        <span>{boss.name}</span>
        <span>
          Pha {boss.phase}/{boss.phaseCount} · {boss.phaseName}
        </span>
      </div>
      <div class="hud-boss-bar">
        <Meter kind="boss" label={boss.name} value={boss.hpRatio} max={1} />
        {boss.thresholds.map((threshold) => (
          <i key={threshold} style={{ left: `${threshold * 100}%` }} />
        ))}
      </div>
    </div>
  );
}

export function TopBar({
  hud,
  touch,
  onPause,
  onToggleAutoAim,
  onInventory,
}: {
  hud: Readonly<HudVm>;
  touch: boolean;
  onPause: () => void;
  onToggleAutoAim: () => void;
  onInventory: () => void;
}) {
  return (
    <div class="hud-head">
      <div class="hud-top">
        <Vitals hud={hud} />
        <Progress hud={hud} />
        <div class="hud-corner">
          {!touch && (
            <AutoAimButton autoAim={hud.autoAim} onToggle={onToggleAutoAim} />
          )}
          <button
            type="button"
            class="hud-pause"
            aria-label="Tạm dừng"
            onMouseDown={keepFocus}
            onClick={onPause}
          >
            ❚❚
          </button>
        </div>
      </div>
      <div class="hud-xp">
        <ScrollIcon />
        <Meter
          kind="xp"
          label="Kinh nghiệm"
          value={hud.xp}
          max={hud.xpNeeded}
        />
      </div>
      <div class="hud-subrow">
        <GearShortcut
          legendaries={hud.legendaries}
          touch={touch}
          skillPoints={hud.skillPoints}
          onInventory={onInventory}
        />
        <div class="hud-bosses">
          {hud.bosses.map((boss, index) => (
            <BossBar key={index} boss={boss} />
          ))}
        </div>
      </div>
      {hud.showPerf && (
        <span class="hud-perf">
          {hud.fps} FPS · {hud.drawCalls} draw
        </span>
      )}
    </div>
  );
}
