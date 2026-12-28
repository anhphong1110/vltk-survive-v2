import { useEffect, useReducer, useRef } from "preact/hooks";
import type {
  SkillBranchId,
  SkillId,
  SkillVariantKey,
} from "../../contracts/skills.ts";
import type { AppAction } from "../../view-models/app/appModel.ts";
import {
  keyCommand,
  runSkillCommand,
  type SkillCommand,
} from "../../view-models/journey/skillTreeKeys.ts";
import {
  initialSkillTreeState,
  skillTreeReducer,
} from "../../view-models/journey/skillTreeState.ts";
import type {
  SkillSlotTargetVm,
  SkillTreeVm,
} from "../../view-models/journey/skillTreeVm.ts";
import { Screen } from "../components/Screen.tsx";
import { SkillDetail } from "../skillTree/SkillDetail.tsx";
import { SkillGrid } from "../skillTree/SkillGrid.tsx";
import {
  domSkillNav,
  useCompact,
  usePadCommands,
  useSkillFocus,
} from "../skillTree/skillTreeDom.ts";
import { SlotBar } from "../skillTree/SlotBar.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";

function useSkillTree(tree: SkillTreeVm) {
  const [state, send] = useReducer(
    skillTreeReducer,
    tree,
    initialSkillTreeState,
  );
  const compact = useCompact();
  useEffect(() => {
    if (!compact) send({ type: "closeSheet" });
  }, [compact]);
  const root = useRef<HTMLDivElement>(null);
  useSkillFocus(root, state.focus);
  const run = (command: SkillCommand): boolean =>
    runSkillCommand(command, {
      vm: tree,
      state,
      send,
      port: domSkillNav(root.current!),
    });
  usePadCommands(root, run);
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat && /^(Enter|Space|Escape)$/.test(event.code)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const command = keyCommand(event.code, event.shiftKey);
    if (command === null || !run(command)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  return { state, send, compact, root, onKeyDown };
}

function SkillTree({
  tree,
  dispatch,
}: {
  tree: SkillTreeVm;
  dispatch: (action: AppAction) => void;
}) {
  const { state, send, compact, root, onKeyDown } = useSkillTree(tree);
  const sheet = compact && state.sheet;
  const detail = tree.details.get(state.selected)!;
  const close = () => dispatch({ type: "back" });
  const pick = (skillId: SkillId) => {
    const again = skillId === state.selected;
    const focus = compact || again ? "detail" : "node";
    send({ type: "select", skillId, sheet: compact, focus });
  };
  const pickBranch = (branch: SkillBranchId) => {
    const skillId = tree.branches.find((b) => b.id === branch)!.nodes[
      detail.node.tier - 1
    ]!.skillId;
    send({ type: "select", skillId, sheet: false, focus: "tab" });
  };
  const invest = (key: SkillVariantKey | null) => {
    const { skillId, name } = detail.node;
    dispatch({
      type: "investSkill",
      skillId,
      variantKey: key ?? undefined,
    });
    const notice = detail.learnNotice ?? "Đã cộng 1 điểm";
    send({ type: "done", notice: `${name}: ${notice}` });
  };
  const pickSlot = (slot: SkillSlotTargetVm) => {
    if (state.swap) send({ type: "pickSlot", index: slot.index });
    else if (slot.skill) pick(slot.skill.skillId);
  };
  const swap = (reserveSkillId: SkillId, equippedIndex: number) => {
    dispatch({ type: "swapSkillSlot", reserveSkillId, equippedIndex });
    const name = tree.reserve.find((s) => s.skillId === reserveSkillId)?.name;
    send({ type: "done", notice: `Đã gắn ${name} vào ô` });
  };
  return (
    <div
      ref={root}
      class={`skill-tree element-${tree.elementId}`}
      onKeyDown={onKeyDown}
    >
      <header class="skill-head" inert={sheet}>
        <h1>
          Cây Kỹ Năng <small>{tree.sectName}</small>
        </h1>
        <p class={`skill-points${tree.points > 0 ? " available" : ""}`}>
          Điểm: {tree.points}
        </p>
        <button
          type="button"
          class="skill-close"
          data-close
          aria-label={tree.returnLabel}
          onClick={close}
        >
          ✕
        </button>
      </header>
      <p class="skill-notice" role="status">
        {state.notice || tree.guidance}
      </p>
      <div class="skill-body">
        <div class="skill-main">
          <SkillGrid
            tree={tree}
            selected={state.selected}
            inert={sheet}
            onPick={pick}
            onBranch={pickBranch}
          />
          <div class="skill-bar" data-region="slots" inert={sheet}>
            <SlotBar
              tree={tree}
              swap={state.swap}
              onSlot={pickSlot}
              onReserve={(skillId) => send({ type: "startSwap", skillId })}
              onCancel={() => send({ type: "back" })}
              onSwap={swap}
            />
            <button
              type="button"
              class="skill-return"
              disabled={state.swap !== null}
              onClick={close}
            >
              {tree.returnLabel}
            </button>
          </div>
        </div>
        <SkillDetail
          detail={detail}
          points={tree.points}
          pending={state.pending}
          sheet={sheet}
          onArm={(key) =>
            send({
              type: "arm",
              pending: { skillId: state.selected, key },
            })
          }
          onCancel={() => send({ type: "back" })}
          onConfirm={invest}
          onSwap={() =>
            send({ type: "startSwap", skillId: state.selected })
          }
          onClose={() => send({ type: "closeSheet" })}
        />
      </div>
    </div>
  );
}

export function SkillTreeScreen({ vm, dispatch }: ScreenViewProps) {
  if (!vm.skillTree) return null;
  return (
    <Screen label="Cây kỹ năng" variant="skilltree" initialFocus="node">
      <SkillTree tree={vm.skillTree} dispatch={dispatch} />
    </Screen>
  );
}
