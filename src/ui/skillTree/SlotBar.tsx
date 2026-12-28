import type { SkillId } from "../../contracts/skills.ts";
import type { SlotSwap } from "../../view-models/journey/skillTreeState.ts";
import type {
  SkillBadgeVm,
  SkillSlotTargetVm,
  SkillTreeVm,
} from "../../view-models/journey/skillTreeVm.ts";
import { ConfirmSpend } from "./SkillDetail.tsx";

export interface SlotBarProps {
  readonly tree: SkillTreeVm;
  readonly swap: SlotSwap | null;
  readonly onSlot: (slot: SkillSlotTargetVm) => void;
  readonly onReserve: (skillId: SkillId) => void;
  readonly onCancel: () => void;
  readonly onSwap: (skillId: SkillId, index: number) => void;
}

function named(skill: SkillBadgeVm): string {
  return `${skill.name} Lv${skill.level}`;
}

function Slot({
  slot,
  incoming,
  chosen,
  onSlot,
}: {
  slot: SkillSlotTargetVm;
  incoming: SkillBadgeVm | undefined;
  chosen: boolean;
  onSlot: (slot: SkillSlotTargetVm) => void;
}) {
  const { skill } = slot;
  const target = incoming !== undefined && incoming.kind === slot.kind;
  const content = skill ? `${skill.name}, cấp ${skill.level}` : "trống";
  return (
    <button
      type="button"
      class={`skill-slot kind-${slot.kind}${target ? " target" : ""}${chosen ? " chosen" : ""}`}
      data-slot={slot.key}
      data-slot-target={target && skill ? true : undefined}
      aria-label={`${target ? "Thay ô" : "Ô"} ${slot.key}: ${content}`}
      disabled={incoming ? !target || !skill : !skill}
      onClick={() => onSlot(slot)}
    >
      <kbd>{slot.key}</kbd>
      <span aria-hidden="true">{skill?.glyph ?? "–"}</span>
      <small aria-hidden="true">{skill ? skill.level : ""}</small>
    </button>
  );
}

function SwapPreview({
  tree,
  swap,
  onCancel,
  onSwap,
}: Pick<SlotBarProps, "tree" | "swap" | "onCancel" | "onSwap">) {
  if (!swap) return null;
  const incoming = tree.reserve.find((s) => s.skillId === swap.skillId);
  if (!incoming) return null;
  const outgoing = tree.slots.find(
    (slot) => slot.kind === incoming.kind && slot.index === swap.index,
  );
  return (
    <div class="skill-swap" role="status">
      {outgoing?.skill && swap.index !== null ? (
        <ConfirmSpend
          key={`${swap.skillId}:${swap.index}`}
          question={`Thay ${named(outgoing.skill)} → ${named(incoming)} ở Ô ${outgoing.key} (giữ nguyên cấp)?`}
          confirmLabel="Đổi chiêu"
          onCancel={onCancel}
          onConfirm={() => onSwap(swap.skillId, outgoing.index)}
        />
      ) : (
        <>
          <p>
            Chọn ô {incoming.kind === "active" ? "1–4" : "Q/E"} để gắn{" "}
            {named(incoming)}.
          </p>
          <button type="button" onClick={onCancel}>
            Hủy đổi
          </button>
        </>
      )}
      <p class="skill-hint">Bí Kíp rút theo 6 chiêu đang gắn.</p>
    </div>
  );
}

export function SlotBar(props: SlotBarProps) {
  const { tree, swap } = props;
  const incoming = tree.reserve.find((s) => s.skillId === swap?.skillId);
  const slot = (entry: SkillSlotTargetVm) => (
    <Slot
      key={entry.key}
      slot={entry}
      incoming={incoming}
      chosen={incoming?.kind === entry.kind && swap?.index === entry.index}
      onSlot={props.onSlot}
    />
  );
  return (
    <>
      <div class="skill-slots" role="group" aria-label="6 ô đang dùng">
        {tree.slots.filter((s) => s.kind === "active").map(slot)}
        <span class="skill-slot-divider" aria-hidden="true" />
        {tree.slots.filter((s) => s.kind === "buff").map(slot)}
      </div>
      <SwapPreview {...props} />
      {tree.reserve.length > 0 && (
        <div class="skill-reserve" role="group" aria-label="Chiêu dự bị">
          <span>Dự bị</span>
          {tree.reserve.map((skill) => (
            <button
              key={skill.skillId}
              type="button"
              class={`kind-${skill.kind}`}
              aria-label={`${skill.name} dự bị, cấp ${skill.level}, gắn vào ô`}
              aria-pressed={swap?.skillId === skill.skillId}
              disabled={swap !== null}
              onClick={() => props.onReserve(skill.skillId)}
            >
              {named(skill)}
              {skill.kind === "buff" && <span class="skill-kind">BUFF</span>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
