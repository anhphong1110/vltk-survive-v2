import { useEffect, useRef } from "preact/hooks";
import type { PendingReforgeVm } from "../../view-models/shop/shopForgeVm.ts";
import { GearTile, RarityBadge } from "../components/GearTile.tsx";

const CHOICE_GUARD_MS = 250;

export function ReforgeChoice({
  pending,
  saveError,
  onKeep,
  onRetrySave,
}: {
  pending: PendingReforgeVm;
  saveError: string | null;
  onKeep: (keep: "current" | "offered") => void;
  onRetrySave: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const shownAt = useRef(performance.now());
  useEffect(() => {
    shownAt.current = performance.now();
    ref.current?.focus();
  }, [pending.item.instanceId, pending.offered]);
  const choose = (keep: "current" | "offered") => {
    if (performance.now() - shownAt.current < CHOICE_GUARD_MS) return;
    onKeep(keep);
  };
  const retrySave = () => {
    ref.current?.focus();
    onRetrySave();
  };
  const { item } = pending;
  return (
    <section
      ref={ref}
      class="reforge-choice"
      aria-label="Chọn kết quả tái luyện"
      tabIndex={-1}
    >
      <div class="reforge-item">
        <GearTile item={item} />
        <div>
          <h2>Tái luyện {item.name}</h2>
          <RarityBadge rarity={item.rarity} />
        </div>
      </div>
      <p class="tip-muted">Hãy chọn một dòng trước khi rời Lò Rèn.</p>
      <div class="reforge-compare">
        <div>
          <h3>Dòng cũ</h3>
          <p>{pending.current ?? "Chưa có dòng"}</p>
          <button type="button" onClick={() => choose("current")}>
            Giữ cũ
          </button>
        </div>
        <div>
          <h3>Dòng mới</h3>
          <p>{pending.offered}</p>
          <button type="button" onClick={() => choose("offered")}>
            Lấy mới
          </button>
        </div>
      </div>
      {saveError && (
        <div class="save-error">
          <p role="alert">⚠ {saveError}</p>
          <button type="button" onClick={retrySave}>
            Thử lưu lại
          </button>
        </div>
      )}
    </section>
  );
}
