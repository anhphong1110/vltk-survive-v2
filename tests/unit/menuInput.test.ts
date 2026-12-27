import type { VNode } from "preact";
import { afterEach, describe, expect, test, vi } from "vitest";
import { moveArrowFocus } from "../../src/ui/components/arrowNav.ts";
import { LevelUpScreen } from "../../src/ui/screens/LevelUpScreen.tsx";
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

type Node = VNode<{ onChoose?: () => void; children?: unknown }>;

function chooseHandlers(node: unknown): (() => void)[] {
  if (Array.isArray(node)) return node.flatMap(chooseHandlers);
  if (typeof node !== "object" || node === null) return [];
  const { onChoose, children } = (node as Node).props;
  return onChoose ? [onChoose] : chooseHandlers(children);
}

describe("level-up open guard", () => {
  afterEach(() => void vi.restoreAllMocks());

  test("ignores every card activation for 250 ms after opening", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(1000);
    const card = {
      key: "a",
      levels: "1",
      elementId: "tho",
      glyph: "A",
      badge: "",
      name: "A",
      tags: [],
      details: [],
    };
    const vm = {
      touch: false,
      levelUp: { title: "Lên cấp", level: 2, cards: [card] },
    } as unknown as AppVm;
    const dispatch = vi.fn();
    const [choose] = chooseHandlers(LevelUpScreen({ vm, dispatch }));
    now.mockReturnValue(1249);
    choose!();
    expect(dispatch).not.toHaveBeenCalled();
    now.mockReturnValue(1250);
    choose!();
    expect(dispatch).toHaveBeenCalledWith({
      type: "chooseLevelUp",
      index: 0,
    });
  });
});
