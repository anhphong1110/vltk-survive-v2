import { SECTS } from "../../contracts/skills.ts";
import { isBossWave } from "../../contracts/waves.ts";
import type { SandboxController } from "../sandboxController.ts";
import { SECT_LABELS } from "../telemetry.ts";
import "./debug.css";

function keepFocus(event: Event): void {
  event.preventDefault();
}

function Action({
  label,
  pressed,
  onClick,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onMouseDown={keepFocus}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function Toggles({ sandbox }: { sandbox: SandboxController }) {
  return (
    <div class="debug-row">
      <Action
        label="Hitbox"
        pressed={sandbox.overlays.showHitboxes}
        onClick={() => sandbox.toggleHitboxes()}
      />
      <Action
        label="Telegraph"
        pressed={sandbox.overlays.showTelegraphs}
        onClick={() => sandbox.toggleTelegraphs()}
      />
      <Action
        label="Bất tử"
        pressed={sandbox.godMode}
        onClick={() => sandbox.toggleGodMode()}
      />
      <Action label="Hồi máu" onClick={() => sandbox.heal()} />
    </div>
  );
}

function WaveControls({ sandbox }: { sandbox: SandboxController }) {
  const { wave, waveCount } = sandbox;
  const waves = Array.from({ length: waveCount }, (_, index) => index + 1);
  return (
    <>
      <div class="debug-row">
        <Action
          label="‹ Màn trước"
          onClick={() => sandbox.jumpToWave(wave - 1)}
        />
        <Action label="Chơi lại màn" onClick={() => sandbox.jumpToWave(wave)} />
        <Action
          label="Màn sau ›"
          onClick={() => sandbox.jumpToWave(wave + 1)}
        />
        <Action label="Diệt hết quái" onClick={() => sandbox.clearWave()} />
      </div>
      <div class="debug-waves">
        {waves.map((target) => (
          <Action
            key={target}
            label={isBossWave(target) ? `M${target}★` : `M${target}`}
            pressed={target === wave}
            onClick={() => sandbox.jumpToWave(target)}
          />
        ))}
      </div>
    </>
  );
}

function SectControls({ sandbox }: { sandbox: SandboxController }) {
  return (
    <>
      <div class="debug-row">
        {SECTS.map((sectId) => (
          <Action
            key={sectId}
            label={SECT_LABELS[sectId]}
            pressed={sectId === sandbox.sectId}
            onClick={() => sandbox.switchSect(sectId)}
          />
        ))}
      </div>
      {sandbox.usesFallbackSkills && (
        <div class="debug-note" role="status">
          {SECT_LABELS[sandbox.sectId]} chưa có chiêu: đang dùng tạm chiêu Huyền
          Lôi.
        </div>
      )}
    </>
  );
}

function Panel({ sandbox }: { sandbox: SandboxController }) {
  return (
    <section class="debug-panel" aria-label="Sandbox QA">
      <Toggles sandbox={sandbox} />
      <WaveControls sandbox={sandbox} />
      <SectControls sandbox={sandbox} />
      <dl class="debug-telemetry">
        {sandbox.telemetry().map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function DebugView({ sandbox }: { sandbox: SandboxController }) {
  if (!sandbox.active) return null;
  return (
    <>
      <button
        type="button"
        class="debug-badge"
        aria-expanded={sandbox.open}
        onMouseDown={keepFocus}
        onClick={() => sandbox.toggle()}
      >
        DEBUG (F9)
      </button>
      {sandbox.open && <Panel sandbox={sandbox} />}
    </>
  );
}
