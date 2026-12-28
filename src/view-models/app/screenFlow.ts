export type SessionPhase =
  | "fighting"
  | "intermission"
  | "victory"
  | "defeat";

export type Screen =
  | "title"
  | "sectSelect"
  | "settings"
  | "run"
  | "results"
  | "codex"
  | "history";
export type Overlay = "pause" | "settings" | "inventory" | "skillTree";
export type ConfirmKind = "replaceRun" | "restart" | "abandon";
export type MenuOrigin = "title" | "results";

export interface FlowState {
  readonly screen: Screen;
  readonly overlay: Overlay | null;
  readonly confirm: ConfirmKind | null;
  readonly direct?: true;
  readonly credits?: true;
  readonly origin?: MenuOrigin;
}

export type FlowEvent =
  | { readonly type: "goTo"; readonly screen: Screen }
  | { readonly type: "openCodex" }
  | { readonly type: "openHistory" }
  | { readonly type: "openSettings" }
  | { readonly type: "openCredits" }
  | { readonly type: "openInventory" }
  | { readonly type: "toggleInventory" }
  | { readonly type: "openSkillTree" }
  | { readonly type: "pause" }
  | { readonly type: "togglePause" }
  | { readonly type: "back" }
  | { readonly type: "ask"; readonly confirm: ConfirmKind };

export function flowAt(screen: Screen): FlowState {
  return { screen, overlay: null, confirm: null };
}

function closeSubOverlay({ direct, ...state }: FlowState): FlowState {
  return { ...state, overlay: direct ? null : "pause" };
}

function openSkillTree(state: FlowState): FlowState {
  return isFlowLive(state)
    ? { ...state, overlay: "skillTree", direct: true }
    : state;
}

function openInventory(state: FlowState): FlowState {
  if (state.confirm !== null) return state;
  if (state.overlay === "pause") return { ...state, overlay: "inventory" };
  if (state.screen !== "run" || state.overlay !== null) return state;
  return { ...state, overlay: "inventory", direct: true };
}

function openCredits(state: FlowState): FlowState {
  if (state.confirm !== null) return state;
  const fromMenu =
    state.overlay === null &&
    (state.screen === "title" || state.screen === "settings");
  return fromMenu || state.overlay === "settings"
    ? { ...state, credits: true }
    : state;
}

function closeCredits(state: FlowState): FlowState {
  const rest = { ...state };
  delete rest.credits;
  return rest;
}

function back(state: FlowState): FlowState {
  if (state.confirm !== null) return { ...state, confirm: null };
  if (state.credits) return closeCredits(state);
  if (state.overlay === "pause") return { ...state, overlay: null };
  if (state.overlay === "inventory" || state.overlay === "skillTree") {
    return closeSubOverlay(state);
  }
  if (state.overlay !== null) return { ...state, overlay: "pause" };
  if (state.screen === "run") return { ...state, overlay: "pause" };
  if (
    state.screen === "settings" ||
    state.screen === "sectSelect" ||
    state.screen === "results"
  ) {
    return flowAt("title");
  }
  if (state.origin !== undefined) return flowAt(state.origin);
  return state;
}

function openMenu(state: FlowState, screen: "codex" | "history"): FlowState {
  const { screen: from } = state;
  const origin = from === "title" || from === "results" ? from : state.origin;
  if (origin === undefined || state.confirm !== null) return state;
  return { ...flowAt(screen), origin };
}

function togglePause(state: FlowState): FlowState {
  if (state.screen !== "run" || state.confirm !== null) return state;
  if (state.overlay !== null && state.overlay !== "pause") return state;
  return { ...state, overlay: state.overlay === null ? "pause" : null };
}

export function nextFlow(state: FlowState, event: FlowEvent): FlowState {
  switch (event.type) {
    case "goTo":
      return flowAt(event.screen);
    case "openCodex":
      return openMenu(state, "codex");
    case "openHistory":
      return openMenu(state, "history");
    case "openSettings":
      if (state.screen === "title") return flowAt("settings");
      return state.overlay === "pause"
        ? { ...state, overlay: "settings" }
        : state;
    case "openCredits":
      return openCredits(state);
    case "openInventory":
      return openInventory(state);
    case "toggleInventory":
      return state.overlay === "inventory" ? back(state) : openInventory(state);
    case "openSkillTree":
      return openSkillTree(state);
    case "pause":
      return state.screen === "run" && state.overlay === null
        ? { ...state, overlay: "pause" }
        : state;
    case "togglePause":
      return togglePause(state);
    case "back":
      return back(state);
    case "ask":
      return { ...state, confirm: event.confirm };
  }
}

export function isFlowLive(state: FlowState): boolean {
  return (
    state.screen === "run" && state.overlay === null && state.confirm === null
  );
}
