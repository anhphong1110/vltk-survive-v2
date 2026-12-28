import type { SkillId } from "../../contracts/skills.ts";
import {
  hasSkillLayer,
  neighbourSkill,
  type SkillDirection,
  type SkillTreeEvent,
  type SkillTreeState,
} from "./skillTreeState.ts";
import type { SkillTreeVm } from "./skillTreeVm.ts";

export type SkillCommand = SkillDirection | "next" | "prev" | "swap" | "back";

export type SkillFocusZone = "node" | "tab" | "other";

export interface SkillNavPort {
  zone(): SkillFocusZone;
  jumpRegion(step: 1 | -1): void;
  stepInRegion(step: 1 | -1): void;
  scrollDetail(step: 1 | -1): boolean;
  leaveGridUpward(): void;
}

export interface SkillCommandContext {
  readonly vm: SkillTreeVm;
  readonly state: SkillTreeState;
  readonly send: (event: SkillTreeEvent) => void;
  readonly port: SkillNavPort;
}

const KEY_COMMANDS: Readonly<Record<string, SkillCommand>> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  KeyG: "swap",
  Escape: "back",
};

export function keyCommand(code: string, shift: boolean): SkillCommand | null {
  if (code === "Tab") return shift ? "prev" : "next";
  return KEY_COMMANDS[code] ?? null;
}

export function canStartSwap(vm: SkillTreeVm, skillId: SkillId): boolean {
  return vm.reserve.some((skill) => skill.skillId === skillId);
}

function moveInGrid(
  { vm, state, send, port }: SkillCommandContext,
  direction: SkillDirection,
  zone: "node" | "tab",
): void {
  const horizontal = direction === "left" || direction === "right";
  if (zone === "tab" && !horizontal) {
    if (direction === "up") return port.leaveGridUpward();
    send({
      type: "select",
      skillId: state.selected,
      sheet: false,
      focus: "node",
    });
    return;
  }
  const skillId = neighbourSkill(vm, state.selected, direction);
  if (skillId !== null) {
    send({ type: "select", skillId, sheet: false, focus: zone });
  } else if (direction === "up") {
    port.leaveGridUpward();
  }
}

function moveOutsideGrid(port: SkillNavPort, direction: SkillDirection): void {
  const step = direction === "left" || direction === "up" ? -1 : 1;
  const vertical = direction === "up" || direction === "down";
  if (vertical && port.scrollDetail(step)) return;
  port.stepInRegion(step);
}

export function runSkillCommand(
  command: SkillCommand,
  context: SkillCommandContext,
): boolean {
  const { vm, state, send, port } = context;
  if (command === "back") {
    if (!hasSkillLayer(state)) return false;
    send({ type: "back" });
  } else if (command === "swap") {
    if (!canStartSwap(vm, state.selected)) return false;
    send({ type: "startSwap", skillId: state.selected });
  } else if (command === "next" || command === "prev") {
    const step = command === "next" ? 1 : -1;
    if (state.swap || state.sheet) port.stepInRegion(step);
    else port.jumpRegion(step);
  } else {
    const zone = port.zone();
    if (zone !== "other" && !state.swap) moveInGrid(context, command, zone);
    else moveOutsideGrid(port, command);
  }
  return true;
}
