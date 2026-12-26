import { useEffect, useRef, useState } from "preact/hooks";

const CONFIRM_GUARD_MS = 250;

export function ConfirmAction({
  label,
  confirmLabel,
  blocked,
  risky,
  onConfirm,
}: {
  label: string;
  confirmLabel: string;
  blocked: string | null;
  risky: boolean;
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
  const arm = () => {
    armedAt.current = performance.now();
    setArmed(true);
  };
  const confirm = () => {
    if (performance.now() - armedAt.current < CONFIRM_GUARD_MS) return;
    setArmed(false);
    onConfirm();
  };
  return (
    <div
      class="actions"
      onKeyDown={(event) => {
        if (event.repeat && /^(Enter|Space)$/.test(event.code)) {
          event.preventDefault();
        }
      }}
    >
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
            {confirmLabel}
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
          {label}
        </button>
      )}
    </div>
  );
}
