import { useRef, useState } from "preact/hooks";
import { Screen } from "../components/Screen.tsx";
import { moveVerticalFocus } from "../components/arrowNav.ts";
import type { SettingsSave } from "../../contracts/storage.ts";
import type { AppAction } from "../../view-models/app/appModel.ts";
import type { ScreenViewProps } from "./TitleScreen.tsx";

type Dispatch = (action: AppAction) => void;

function change(dispatch: Dispatch, patch: Partial<SettingsSave>): void {
  dispatch({ type: "changeSettings", patch });
}

const SLIDER_KEYS: ReadonlySet<string> = new Set([
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

function Volume({
  label,
  value,
  muted,
  onChange,
  onRelease,
}: {
  label: string;
  value: number;
  muted: boolean;
  onChange: (value: number) => void;
  onRelease?: () => void;
}) {
  const [draft, setDraft] = useState<number | null>(null);
  const keyHeld = useRef(false);
  const percent = draft ?? Math.round(value * 100);
  return (
    <label class={muted ? "setting slider muted" : "setting slider"}>
      <span>
        {label} <output>{percent}%</output>
      </span>
      <input
        type="range"
        min="0"
        max="100"
        step="5"
        value={percent}
        onInput={(event) => setDraft(Number(event.currentTarget.value))}
        onChange={(event) => {
          onChange(Number(event.currentTarget.value) / 100);
          setDraft(null);
          if (!keyHeld.current) onRelease?.();
        }}
        onKeyDown={(event) => {
          if (SLIDER_KEYS.has(event.key)) keyHeld.current = true;
        }}
        onKeyUp={(event) => {
          if (!keyHeld.current || !SLIDER_KEYS.has(event.key)) return;
          keyHeld.current = false;
          onRelease?.();
        }}
        onBlur={() => {
          keyHeld.current = false;
        }}
      />
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label class="setting toggle">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.repeat) return;
          event.preventDefault();
          onChange(!checked);
        }}
      />
    </label>
  );
}

export function SettingsScreen({
  vm,
  dispatch,
  onTestSfx,
}: ScreenViewProps & { onTestSfx: () => void }) {
  const { settings } = vm;
  const muted = settings.muted ?? false;
  return (
    <Screen label="Cài đặt" variant="settings" initialFocus="field">
      <h1>Cài đặt</h1>
      <div
        onKeyDown={(event) =>
          moveVerticalFocus(event, "input, select, button")
        }
      >
        <Toggle
          label="Tắt tiếng (Mute)"
          checked={muted}
          onChange={(muted) => change(dispatch, { muted })}
        />
        <Volume
          label="Âm lượng tổng"
          value={settings.masterVolume}
          muted={muted}
          onChange={(masterVolume) => change(dispatch, { masterVolume })}
        />
        <Volume
          label="Nhạc"
          value={settings.musicVolume}
          muted={muted}
          onChange={(musicVolume) => change(dispatch, { musicVolume })}
        />
        <Volume
          label="Hiệu ứng âm thanh"
          value={settings.sfxVolume}
          muted={muted}
          onChange={(sfxVolume) => change(dispatch, { sfxVolume })}
          onRelease={onTestSfx}
        />
        <label class="setting">
          <span>Chất lượng đồ họa</span>
          <select
            value={settings.graphicsQuality}
            onChange={(event) =>
              change(dispatch, {
                graphicsQuality: event.currentTarget
                  .value as SettingsSave["graphicsQuality"],
              })
            }
          >
            <option value="low">Thấp</option>
            <option value="medium">Vừa</option>
            <option value="high">Cao</option>
          </select>
        </label>
        <Toggle
          label="Tự ngắm mặc định"
          checked={settings.autoAim}
          onChange={(autoAim) => change(dispatch, { autoAim })}
        />
        <Toggle
          label="Tự ngắm khi dùng tay cầm"
          checked={settings.gamepadAutoAim ?? true}
          onChange={(gamepadAutoAim) => change(dispatch, { gamepadAutoAim })}
        />
        <Toggle
          label="Rung màn"
          checked={settings.screenShake}
          onChange={(screenShake) => change(dispatch, { screenShake })}
        />
        <Toggle
          label="Giảm chuyển động"
          checked={settings.reducedMotion ?? false}
          onChange={(reducedMotion) => change(dispatch, { reducedMotion })}
        />
        <Toggle
          label="Hiện FPS / draw call"
          checked={settings.showPerf ?? false}
          onChange={(showPerf) => change(dispatch, { showPerf })}
        />
        {vm.error && <p role="alert">{vm.error}</p>}
        <div class="actions">
          <button
            type="button"
            onClick={() => dispatch({ type: "resetAudio" })}
          >
            Mặc định âm thanh
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: "openCredits" })}
          >
            Ghi công
          </button>
          <button
            type="button"
            data-primary
            onClick={() => dispatch({ type: "back" })}
          >
            Quay lại
          </button>
        </div>
      </div>
    </Screen>
  );
}
