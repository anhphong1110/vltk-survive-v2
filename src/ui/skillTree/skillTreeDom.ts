import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { SkillTreeState } from "../../view-models/journey/skillTreeState.ts";
import type {
  SkillCommand,
  SkillNavPort,
} from "../../view-models/journey/skillTreeKeys.ts";

const COMPACT_QUERY = "(max-width: 599px)";

export function useCompact(): boolean {
  const [compact, setCompact] = useState(
    () => window.matchMedia(COMPACT_QUERY).matches,
  );
  useEffect(() => {
    const query = window.matchMedia(COMPACT_QUERY);
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return compact;
}

function visible(node: HTMLElement): boolean {
  return !node.closest("[inert]") && node.getClientRects().length > 0;
}

function all(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)].filter(visible);
}

function focusFirst(root: HTMLElement, selectors: readonly string[]): void {
  for (const selector of selectors) {
    const [node] = all(root, selector);
    if (node) return node.focus();
  }
  root.focus();
}

const SCROLL_STEP_PX = 64;

const REGION_ENTRIES = [
  '[data-node][aria-current="true"]',
  "[data-autofocus]:not([disabled])",
  "[data-slot]:not([disabled])",
  "button:not([disabled])",
];

function regionOfFocus(root: HTMLElement): HTMLElement | null {
  const region = document.activeElement?.closest<HTMLElement>("[data-region]");
  return region && root.contains(region) ? region : null;
}

function activeRegion(root: HTMLElement): HTMLElement | undefined {
  return regionOfFocus(root) ?? all(root, '[data-region="detail"]')[0];
}

export function domSkillNav(root: HTMLElement): SkillNavPort {
  return {
    zone() {
      const active = document.activeElement;
      if (active?.closest("[data-node]")) return "node";
      return active?.closest('[role="tab"]') ? "tab" : "other";
    },
    jumpRegion(step) {
      const regions = all(root, "[data-region]");
      const current = regions.indexOf(regionOfFocus(root)!);
      const next =
        current < 0 ? 0 : (current + step + regions.length) % regions.length;
      focusFirst(regions[next]!, REGION_ENTRIES);
    },
    scrollDetail(step) {
      const region = activeRegion(root);
      if (region?.dataset["region"] !== "detail") return false;
      const { scrollTop, scrollHeight, clientHeight } = region;
      const room =
        step > 0 ? scrollHeight - clientHeight - scrollTop : scrollTop;
      if (room < 1) return false;
      region.scrollBy({ top: step * SCROLL_STEP_PX });
      return true;
    },
    stepInRegion(step) {
      const region = activeRegion(root) ?? root;
      const buttons = all(region, "button:not([disabled])");
      if (buttons.length === 0) return;
      const current = buttons.indexOf(document.activeElement as HTMLElement);
      const next =
        current < 0
          ? 0
          : (current + step + buttons.length) % buttons.length;
      buttons[next]!.focus();
    },
    leaveGridUpward() {
      focusFirst(root, [
        '[role="tab"][aria-selected="true"]:not(:focus)',
        "[data-close]",
      ]);
    },
  };
}

const FOCUS_SELECTORS = {
  node: ['[data-node][aria-current="true"]'],
  tab: ['[role="tab"][aria-selected="true"]'],
  detail: [
    '[data-region="detail"] [data-autofocus]:not([disabled])',
    '[data-region="detail"]',
  ],
  cancel: ["[data-cancel]"],
  slot: ["[data-slot-target]", "[data-slot]:not([disabled])"],
} as const;

export function useSkillFocus(
  root: RefObject<HTMLDivElement | null>,
  focus: SkillTreeState["focus"],
): void {
  useLayoutEffect(() => {
    if (focus.serial === 0 || !root.current) return;
    focusFirst(root.current, FOCUS_SELECTORS[focus.target]);
  }, [focus.serial]);
}

function padCommand(event: Event): SkillCommand {
  const { detail } = event as CustomEvent<unknown>;
  if (event.type === "padsecondary") return "swap";
  if (event.type === "padshoulder") return detail === 1 ? "next" : "prev";
  return detail as SkillCommand;
}

const PAD_EVENTS = ["padmove", "padshoulder", "padsecondary"] as const;

export function usePadCommands(
  root: RefObject<HTMLDivElement | null>,
  run: (command: SkillCommand) => boolean,
): void {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const handle = (event: Event) => {
      event.preventDefault();
      latest.current(padCommand(event));
    };
    for (const type of PAD_EVENTS) element.addEventListener(type, handle);
    return () => {
      for (const type of PAD_EVENTS) element.removeEventListener(type, handle);
    };
  }, []);
}
