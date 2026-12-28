import type { SkillId, SkillVariantKey } from "../../contracts/skills.ts";
import type { SkillTreeVm } from "./skillTreeVm.ts";

export type SkillFocusTarget = "node" | "tab" | "detail" | "cancel" | "slot";

export interface PendingSpend {
  readonly skillId: SkillId;
  readonly key: SkillVariantKey | null;
}

export interface SlotSwap {
  readonly skillId: SkillId;
  readonly index: number | null;
}

export interface SkillTreeState {
  readonly selected: SkillId;
  readonly sheet: boolean;
  readonly pending: PendingSpend | null;
  readonly swap: SlotSwap | null;
  readonly notice: string;
  readonly focus: {
    readonly target: SkillFocusTarget;
    readonly serial: number;
  };
}

export type SkillTreeEvent =
  | {
      readonly type: "select";
      readonly skillId: SkillId;
      readonly sheet: boolean;
      readonly focus?: SkillFocusTarget;
    }
  | { readonly type: "arm"; readonly pending: PendingSpend }
  | { readonly type: "startSwap"; readonly skillId: SkillId }
  | { readonly type: "pickSlot"; readonly index: number }
  | { readonly type: "done"; readonly notice: string }
  | { readonly type: "closeSheet" }
  | { readonly type: "back" };

export type SkillDirection = "up" | "down" | "left" | "right";

export function initialSkillTreeState(vm: SkillTreeVm): SkillTreeState {
  const nodes = vm.branches.flatMap((branch) => branch.nodes);
  const first =
    nodes.find((node) => node.canInvest && node.level > 0) ??
    nodes.find((node) => node.canInvest) ??
    nodes.find((node) => node.level > 0) ??
    nodes[0]!;
  return {
    selected: first.skillId,
    sheet: false,
    pending: null,
    swap: null,
    notice: "",
    focus: { target: "node", serial: 0 },
  };
}

function focusing(
  state: SkillTreeState,
  target: SkillFocusTarget,
): SkillTreeState["focus"] {
  return { target, serial: state.focus.serial + 1 };
}

export function hasSkillLayer(state: SkillTreeState): boolean {
  return state.sheet || state.pending !== null || state.swap !== null;
}

function stepBack(state: SkillTreeState): SkillTreeState {
  const home = state.sheet ? "detail" : "node";
  if (state.pending) {
    return { ...state, pending: null, focus: focusing(state, "detail") };
  }
  if (state.swap?.index != null) {
    return {
      ...state,
      swap: { ...state.swap, index: null },
      focus: focusing(state, "slot"),
    };
  }
  if (state.swap) {
    return { ...state, swap: null, focus: focusing(state, home) };
  }
  if (state.sheet) {
    return { ...state, sheet: false, focus: focusing(state, "node") };
  }
  return state;
}

export function skillTreeReducer(
  state: SkillTreeState,
  event: SkillTreeEvent,
): SkillTreeState {
  switch (event.type) {
    case "select":
      return {
        ...state,
        selected: event.skillId,
        sheet: event.sheet,
        pending: null,
        swap: null,
        notice: "",
        focus: event.focus ? focusing(state, event.focus) : state.focus,
      };
    case "arm":
      return {
        ...state,
        pending: event.pending,
        swap: null,
        notice: "",
        focus: focusing(state, "cancel"),
      };
    case "startSwap":
      return {
        ...state,
        selected: event.skillId,
        sheet: false,
        pending: null,
        swap: { skillId: event.skillId, index: null },
        notice: "",
        focus: focusing(state, "slot"),
      };
    case "pickSlot":
      return state.swap
        ? {
            ...state,
            swap: { ...state.swap, index: event.index },
            focus: focusing(state, "cancel"),
          }
        : state;
    case "done":
      return {
        ...state,
        pending: null,
        swap: null,
        notice: event.notice,
        focus: focusing(state, state.sheet ? "detail" : "node"),
      };
    case "closeSheet":
      return state.sheet
        ? {
            ...state,
            sheet: false,
            pending: null,
            focus: focusing(state, "node"),
          }
        : state;
    case "back":
      return stepBack(state);
  }
}

export function neighbourSkill(
  vm: SkillTreeVm,
  selected: SkillId,
  direction: SkillDirection,
): SkillId | null {
  const column = vm.branches.findIndex((branch) =>
    branch.nodes.some((node) => node.skillId === selected),
  );
  if (column < 0) return null;
  const row = vm.branches[column]!.nodes.findIndex(
    (node) => node.skillId === selected,
  );
  const columnStep = direction === "left" ? -1 : direction === "right" ? 1 : 0;
  const rowStep = direction === "up" ? -1 : direction === "down" ? 1 : 0;
  return (
    vm.branches[column + columnStep]?.nodes[row + rowStep]?.skillId ?? null
  );
}
