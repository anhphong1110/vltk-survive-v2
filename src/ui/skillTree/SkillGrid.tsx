import { useState } from "preact/hooks";
import type { SkillBranchId, SkillId } from "../../contracts/skills.ts";
import type {
  SkillNodeVm,
  SkillTreeVm,
} from "../../view-models/journey/skillTreeVm.ts";
import { HoldPress } from "../components/gestures.ts";

interface PeekHandlers {
  readonly peek: SkillId | null;
  down(skillId: SkillId, event: PointerEvent): void;
  move(event: PointerEvent): void;
  release(): void;
  consumeClick(): boolean;
}

function usePeek(): PeekHandlers {
  const [peek, setPeek] = useState<SkillId | null>(null);
  const [hold] = useState(() => {
    const target: { skillId: SkillId | null } = { skillId: null };
    return { target, press: new HoldPress(() => setPeek(target.skillId)) };
  });
  return {
    peek,
    down(skillId, event) {
      hold.target.skillId = skillId;
      hold.press.down(event.clientX, event.clientY);
    },
    move: (event) => hold.press.move(event.clientX, event.clientY),
    release() {
      hold.press.cancel();
      setPeek(null);
    },
    consumeClick: () => hold.press.consumeClick(),
  };
}

export function SkillNode({
  node,
  selected,
  peek,
  onPick,
}: {
  node: SkillNodeVm;
  selected: boolean;
  peek: PeekHandlers;
  onPick: (skillId: SkillId) => void;
}) {
  const locked = node.state === "locked";
  return (
    <button
      type="button"
      class={`skill-node is-${node.state} kind-${node.kind}${node.variantReady ? " variant-ready" : ""}`}
      data-node={node.skillId}
      tabIndex={selected ? 0 : -1}
      aria-current={selected ? "true" : undefined}
      aria-label={node.label}
      title={node.lockReason ?? node.name}
      onPointerDown={(event) => peek.down(node.skillId, event)}
      onPointerMove={peek.move}
      onPointerUp={peek.release}
      onPointerCancel={peek.release}
      onPointerLeave={peek.release}
      onClick={() => {
        if (!peek.consumeClick()) onPick(node.skillId);
      }}
    >
      <span class="skill-name">{node.name}</span>
      <span class="skill-meta" aria-hidden="true">
        {locked && <span class="skill-lock">🔒 {node.lockProgress}</span>}
        {node.state === "maxed" ? (
          <b class="skill-max">MAX</b>
        ) : (
          (!locked || node.level > 0) && <span>{node.level}/6</span>
        )}
        {node.variant && <span class="skill-tag">{node.variant}</span>}
        {node.slot && <span class="skill-tag">Ô {node.slot}</span>}
        {node.reserve && <span class="skill-tag">Dự bị</span>}
        {node.kind === "buff" && <span class="skill-kind">BUFF</span>}
        {node.legendary && <span class="skill-seal">Ấn</span>}
      </span>
      {node.variantReady && (
        <span class="skill-lv4" aria-hidden="true">
          Lv4 A/B
        </span>
      )}
      {node.canInvest && !node.variantReady && (
        <span class="skill-plus" aria-hidden="true">
          +
        </span>
      )}
    </button>
  );
}

export function SkillGrid({
  tree,
  selected,
  inert,
  onPick,
  onBranch,
}: {
  tree: SkillTreeVm;
  selected: SkillId;
  inert: boolean;
  onPick: (skillId: SkillId) => void;
  onBranch: (branch: SkillBranchId) => void;
}) {
  const peek = usePeek();
  const nodes = tree.branches.flatMap((branch) => branch.nodes);
  const active = nodes.find((node) => node.skillId === selected)?.branch;
  const peeked = nodes.find((node) => node.skillId === peek.peek);
  return (
    <section class="skill-pane" data-region="tree" inert={inert}>
      <div class="skill-tabs" role="tablist" aria-label="Nhánh kỹ năng">
        {tree.branches.map((branch) => (
          <button
            key={branch.id}
            type="button"
            role="tab"
            aria-selected={branch.id === active}
            tabIndex={branch.id === active ? 0 : -1}
            onClick={() => onBranch(branch.id)}
          >
            {branch.name} {branch.points}
          </button>
        ))}
      </div>
      <div class="skill-grid">
        <ol class="skill-tiers" aria-hidden="true">
          {tree.tiers.map((tier) => (
            <li key={tier.tier}>{tier.label}</li>
          ))}
        </ol>
        {tree.branches.map((branch) => (
          <div
            key={branch.id}
            class={`skill-branch${branch.id === active ? " active" : ""}`}
            role="group"
            aria-label={`Nhánh ${branch.name}, ${branch.points} điểm`}
          >
            <h2>
              {branch.name} ({branch.points})<small>{branch.role}</small>
            </h2>
            <ul>
              {branch.nodes.map((node) => (
                <li
                  key={node.skillId}
                  class={node.state === "locked" ? undefined : "open"}
                >
                  <SkillNode
                    node={node}
                    selected={node.skillId === selected}
                    peek={peek}
                    onPick={onPick}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {peeked && (
        <p class="skill-peek" role="tooltip">
          <b>{peeked.name}</b> · {peeked.level}/6
          {peeked.lockReason && <span>{peeked.lockReason}</span>}
        </p>
      )}
    </section>
  );
}
