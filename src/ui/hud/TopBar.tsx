import type { BossVm, HudVm } from "../../view-models/hudVm.ts";

function percentOf(value: number, max: number): string {
  const ratio = max > 0 ? value / max : 0;
  return `${100 * Math.min(1, Math.max(0, ratio))}%`;
}

export function keepFocus(event: Event): void {
  event.preventDefault();
}

function Meter({
  kind,
  label,
  value,
  max,
}: {
  kind: string;
  label: string;
  value: number;
  max: number;
}) {
  return (
    <div
      class={`meter meter-${kind}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
    >
      <span style={{ width: percentOf(value, max) }} />
    </div>
  );
}

function Vitals({ hud }: { hud: Readonly<HudVm> }) {
  return (
    <div class="hud-vitals">
      <div>
        ♥ {hud.hp}/{hud.maxHp}
      </div>
      <Meter kind="hp" label="Máu" value={hud.hp} max={hud.maxHp} />
      <Meter kind="shield" label="Khiên" value={hud.shield} max={hud.maxHp} />
      <div class="hud-vitals-foot">
        <span>Cấp {hud.level}</span>
        <span class="hud-gold">{hud.gold} vàng</span>
        {hud.shield > 0 && <span class="hud-shield">+{hud.shield}</span>}
      </div>
    </div>
  );
}

function Progress({ hud }: { hud: Readonly<HudVm> }) {
  return (
    <div class="hud-progress">
      <div>
        Ải {hud.stage}/{hud.stageCount}
      </div>
      <Meter kind="wave" label="Tiến độ ải" value={hud.waveRatio} max={1} />
      <div class="hud-zone">{hud.zone}</div>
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
  onPause,
  onToggleAutoAim,
}: {
  hud: Readonly<HudVm>;
  onPause: () => void;
  onToggleAutoAim: () => void;
}) {
  return (
    <div class="hud-head">
      <div class="hud-top">
        <Vitals hud={hud} />
        <Progress hud={hud} />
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
      <Meter
        kind="xp"
        label="Kinh nghiệm"
        value={hud.xp}
        max={hud.xpNeeded}
      />
      {hud.boss.visible && <BossBar boss={hud.boss} />}
      <div class="hud-chips">
        {hud.showPerf && (
          <span class="hud-perf">
            {hud.fps} FPS · {hud.drawCalls} draw
          </span>
        )}
        <button
          type="button"
          class="hud-auto"
          aria-pressed={hud.autoAim}
          onMouseDown={keepFocus}
          onClick={onToggleAutoAim}
        >
          Tự ngắm: {hud.autoAim ? "Bật" : "Tắt"}
        </button>
      </div>
    </div>
  );
}
