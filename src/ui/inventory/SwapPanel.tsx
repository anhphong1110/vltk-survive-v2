import { useEffect, useRef, useState } from "preact/hooks";
import type { SwapVm } from "../../view-models/inventoryVm.ts";

const CONFIRM_GUARD_MS = 250;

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

export function SwapPanel({
  swap,
  action,
  blocked,
  onConfirm,
}: {
  swap: SwapVm;
  action: string;
  blocked: string | null;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  const armedAt = useRef(0);
  const actButton = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);
  const cancel = () => {
    cancelled.current = true;
    setArmed(false);
  };
  useEffect(() => {
    if (!armed) {
      if (cancelled.current) actButton.current?.focus();
      cancelled.current = false;
      return;
    }
    confirmButton.current?.focus();
    const onEscape = (event: KeyboardEvent) => {
      if (event.code !== "Escape" || event.repeat) return;
      if (confirmButton.current?.closest("[inert]")) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };
    document.addEventListener("keydown", onEscape, true);
    return () => document.removeEventListener("keydown", onEscape, true);
  }, [armed]);
  const risky = swap.warnings.length > 0;
  const arm = () => {
    armedAt.current = performance.now();
    setArmed(true);
  };
  const confirm = () => {
    if (performance.now() - armedAt.current < CONFIRM_GUARD_MS) return;
    onConfirm();
  };
  return (
    <section
      class="swap-panel"
      aria-label={`${action} — xem trước`}
      onKeyDown={(event) => {
        if (
          event.repeat &&
          (event.code === "Space" || event.code === "Enter")
        ) {
          event.preventDefault();
        }
      }}
    >
      <p class="swap-kept">{swap.kept}</p>
      {swap.changes.length > 0 && (
        <ul class="tip-list">
          {swap.changes.map((change) => (
            <li key={change.label}>
              <span>{change.label}</span>
              <span>
                {change.from} → {change.to}
                {change.trend && <TrendArrow trend={change.trend} />}
              </span>
            </li>
          ))}
        </ul>
      )}
      {risky && (
        <ul class="swap-warnings" role="alert">
          {swap.warnings.map((warning) => (
            <li key={warning}>⚠ {warning}</li>
          ))}
        </ul>
      )}
      {blocked && <p class="tip-muted">{blocked}</p>}
      <div class="actions">
        {armed && !blocked ? (
          <>
            <button type="button" onClick={cancel}>
              Hủy
            </button>
            <button
              type="button"
              class="confirm-action"
              key="confirm"
              ref={confirmButton}
              onClick={confirm}
            >
              Xác nhận {action.toLocaleLowerCase("vi")}
            </button>
          </>
        ) : (
          <button
            type="button"
            key="act"
            ref={actButton}
            disabled={blocked !== null}
            onClick={risky ? arm : onConfirm}
          >
            {action}
          </button>
        )}
      </div>
    </section>
  );
}
