import { useEffect, useRef } from "preact/hooks";
import type { RingPreviewVm } from "../../view-models/shop/shopForgeVm.ts";
import { PriceButton } from "../components/PriceButton.tsx";
import { RingView } from "../inventory/RingView.tsx";
import { StatChangeList } from "../inventory/StatChangeList.tsx";

export function RingPreview({
  preview,
  opener,
  onCancel,
  onConfirm,
}: {
  preview: RingPreviewVm;
  opener: { readonly current: HTMLElement | null };
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, [preview.title]);
  const leave = (action: () => void) => {
    const initiator = opener.current;
    ref.current
      ?.closest(".bench-result")
      ?.querySelector<HTMLElement>(".bench-detail")
      ?.focus({ preventScroll: true });
    action();
    if (initiator?.isConnected) initiator.focus();
  };
  return (
    <section class="ring-preview" ref={ref} aria-label={preview.title}>
      <h3>{preview.title}</h3>
      <RingView
        slots={preview.slots}
        edges={preview.edges}
        status={preview.status}
      />
      <p class="ring-summary">{preview.summary}</p>
      <ul class="tip-list" aria-label="Cạnh thay đổi">
        {preview.edgeChanges.length === 0 && (
          <li class="tip-muted">Không cạnh nào đổi trạng thái</li>
        )}
        {preview.edgeChanges.map((change) => (
          <li key={change} class="tip-wrap">
            Đổi: {change}
          </li>
        ))}
      </ul>
      <StatChangeList changes={preview.changes} />
      <p class="tip-muted">{preview.resonance}</p>
      <div class="actions">
        <button type="button" onClick={() => leave(onCancel)}>
          Hủy
        </button>
        <PriceButton
          label={preview.confirmLabel}
          price={preview.confirm.price}
          blocked={preview.confirm.blocked}
          onClick={() => leave(onConfirm)}
        />
      </div>
    </section>
  );
}
