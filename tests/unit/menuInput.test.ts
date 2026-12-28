import type { VNode } from "preact";
import { afterEach, describe, expect, test, vi } from "vitest";
import { moveArrowFocus } from "../../src/ui/components/arrowNav.ts";
import { RestModal } from "../../src/ui/components/RestModal.tsx";
import type { AppVm } from "../../src/view-models/app/appModel.ts";

vi.mock("preact/hooks", () => ({
  useRef: <T>(current: T) => ({ current }),
  useLayoutEffect: (effect: () => void) => effect(),
}));

function arrowPress(code: string, repeat = false) {
  const items = [0, 1, 2].map(() => {
    const item = {
      focus: vi.fn(),
      contains: (target: unknown) => target === item,
    };
    return item;
  });
  const preventDefault = vi.fn();
  const event = {
    code,
    repeat,
    preventDefault,
    target: items[0],
    currentTarget: { querySelectorAll: () => items },
  };
  moveArrowFocus(event as unknown as KeyboardEvent, ".level-card");
  return { focused: items.map((item) => item.focus.mock.calls.length), event };
}

describe("arrow navigation", () => {
  test("steps and wraps between cards", () => {
    expect(arrowPress("ArrowRight").focused).toEqual([0, 1, 0]);
    expect(arrowPress("ArrowUp").focused).toEqual([0, 0, 1]);
  });

  test("swallows a held arrow without moving focus", () => {
    const { focused, event } = arrowPress("ArrowDown", true);
    expect(focused).toEqual([0, 0, 0]);
    expect(event.preventDefault).toHaveBeenCalled();
  });

  test("leaves other keys to the browser, even when repeating", () => {
    const { event } = arrowPress("Tab", true);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

type Node = VNode<{ onClick?: () => void; children?: unknown }>;

function clickHandlers(node: unknown): (() => void)[] {
  if (Array.isArray(node)) return node.flatMap(clickHandlers);
  if (typeof node !== "object" || node === null) return [];
  const { onClick, children } = (node as Node).props;
  return onClick ? [onClick] : clickHandlers(children);
}

describe("modal open guard", () => {
  afterEach(() => void vi.restoreAllMocks());

  test("ignores every choice activation for 250 ms after opening", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(1000);
    const option = {
      choice: "recover",
      label: "A",
      gain: "",
      preview: "",
      blocked: null,
    };
    const vm = { rest: { options: [option] } } as unknown as AppVm;
    const dispatch = vi.fn();
    const [choose] = clickHandlers(RestModal({ vm, dispatch }));
    now.mockReturnValue(1249);
    choose!();
    expect(dispatch).not.toHaveBeenCalled();
    now.mockReturnValue(1250);
    choose!();
    expect(dispatch).toHaveBeenCalledWith({
      type: "takeRest",
      choice: "recover",
    });
  });
});
