import { useRef } from "preact/hooks";
import type { SkillVariantKey } from "../../contracts/skills.ts";
import type { SkillDetailVm } from "../../view-models/journey/skillDetailVm.ts";
import type { PendingSpend } from "../../view-models/journey/skillTreeState.ts";
import type { DetailLineVm } from "../../view-models/shared/skillText.ts";
import { isCloseSwipe } from "../components/gestures.ts";
import { useOpenGuard } from "../components/useOpenGuard.ts";

export interface SkillDetailProps {
  readonly detail: SkillDetailVm;
  readonly points: number;
  readonly pending: PendingSpend | null;
  readonly sheet: boolean;
  readonly onArm: (key: SkillVariantKey | null) => void;
  readonly onCancel: () => void;
  readonly onConfirm: (key: SkillVariantKey | null) => void;
  readonly onSwap: () => void;
  readonly onClose: () => void;
}

function Lines({ lines }: { lines: readonly DetailLineVm[] }) {
  return (
    <ul class="skill-lines">
      {lines.map((line) => (
        <li key={line.text} class={line.tone}>
          {line.text}
        </li>
      ))}
    </ul>
  );
}

export function ConfirmSpend({
  question,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  question: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const guard = useOpenGuard();
  return (
    <div class="skill-confirm" role="group" aria-label={question}>
      <p role="alert">{question}</p>
      <div class="actions">
        <button type="button" data-cancel data-autofocus onClick={onCancel}>
          Hủy
        </button>
        <button
          type="button"
          class="skill-commit"
          onClick={() => guard(onConfirm)}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}

function confirmCopy(detail: SkillDetailVm, key: SkillVariantKey | null) {
  const variant = detail.variants.find((entry) => entry.key === key);
  if (!variant) {
    return {
      question: `Cộng 1 điểm vào ${detail.node.name}? Không hoàn lại được.`,
      confirmLabel: "Xác nhận · Không hoàn lại",
    };
  }
  return {
    question: `Khóa nhánh ${variant.name}? Lựa chọn này không hoàn lại được.`,
    confirmLabel: `Khóa nhánh ${variant.letter} · Không hoàn lại`,
  };
}

function Variants({
  detail,
  pending,
  onArm,
}: Pick<SkillDetailProps, "detail" | "pending" | "onArm">) {
  if (detail.variants.length === 0) return null;
  return (
    <div class="skill-variants">
      <h3>Chọn nhánh Lv4 · không hoàn lại</h3>
      {detail.variants.map((variant, index) => (
        <div
          key={variant.key}
          class={`skill-variant-card${pending?.key === variant.key ? " chosen" : ""}`}
        >
          <h4>
            {variant.letter} · {variant.name}
          </h4>
          <Lines lines={variant.details} />
          <button
            type="button"
            data-autofocus={
              index === 0 && detail.node.canInvest ? true : undefined
            }
            aria-pressed={pending?.key === variant.key}
            disabled={!detail.node.canInvest}
            onClick={() => onArm(variant.key)}
          >
            Chọn nhánh {variant.letter}
          </button>
        </div>
      ))}
    </div>
  );
}

function SpendActions(props: SkillDetailProps) {
  const { detail, pending, points } = props;
  const { node } = detail;
  if (pending && pending.skillId === node.skillId && node.canInvest) {
    return (
      <ConfirmSpend
        key={`${node.skillId}:${pending.key}`}
        {...confirmCopy(detail, pending.key)}
        onCancel={props.onCancel}
        onConfirm={() => props.onConfirm(pending.key)}
      />
    );
  }
  if (node.canInvest && !node.variantReady) {
    return (
      <button
        type="button"
        class="skill-spend"
        data-autofocus
        onClick={() => props.onArm(null)}
      >
        +1 điểm
      </button>
    );
  }
  const waiting =
    points === 0 && node.state !== "maxed" && node.state !== "locked";
  return waiting ? <p class="skill-hint">Hết điểm kỹ năng.</p> : null;
}

function useSwipeClose(onClose: () => void) {
  const from = useRef({ x: 0, y: 0 });
  return {
    onPointerDown: (event: PointerEvent) => {
      from.current = { x: event.clientX, y: event.clientY };
    },
    onPointerUp: (event: PointerEvent) => {
      const dx = event.clientX - from.current.x;
      const dy = event.clientY - from.current.y;
      if (dy > Math.abs(dx) && isCloseSwipe(dx, dy)) onClose();
    },
  };
}

export function SkillDetail(props: SkillDetailProps) {
  const { detail, sheet } = props;
  const { node } = detail;
  const swipe = useSwipeClose(props.onClose);
  return (
    <aside
      class={`skill-detail${sheet ? " open" : ""}`}
      data-region="detail"
      aria-label={`Chi tiết ${node.name}`}
      tabIndex={-1}
    >
      <header class="skill-detail-head" {...swipe}>
        <span class="skill-glyph" aria-hidden="true">
          {node.glyph}
        </span>
        <h2>{node.name}</h2>
        <p>{detail.meta}</p>
      </header>
      <p class="skill-tags">{detail.tags.join(" · ")}</p>
      {node.legendary && (
        <p class="skill-legendary">Bị đổi bởi {node.legendary}</p>
      )}
      {node.lockReason && <p class="skill-reason">🔒 {node.lockReason}</p>}
      <h3>{detail.heading}</h3>
      <Lines lines={detail.lines} />
      <Variants {...props} />
      {detail.note && <p class="skill-hint">{detail.note}</p>}
      <div class="skill-detail-actions">
        <SpendActions {...props} />
        {node.reserve && (
          <button type="button" onClick={props.onSwap}>
            Gắn vào ô (G)
          </button>
        )}
        <button type="button" class="skill-sheet-close" onClick={props.onClose}>
          Đóng
        </button>
      </div>
    </aside>
  );
}
