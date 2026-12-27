import { readFileSync } from "node:fs";
import type { VNode } from "preact";
import { afterEach, describe, expect, test, vi } from "vitest";
import { Screen } from "../../src/ui/components/Screen.tsx";
import { CodexScreen } from "../../src/ui/screens/CodexScreen.tsx";
import { HistoryScreen } from "../../src/ui/screens/HistoryScreen.tsx";
import type { AppVm } from "../../src/view-models/appModel.ts";

vi.mock("preact/hooks", () => ({
  useState: <T>(initial: T) => [initial, () => undefined],
  useRef: <T>(current: T) => ({ current }),
  useEffect: () => undefined,
  useLayoutEffect: () => undefined,
  useMemo: <T>(factory: () => T) => factory(),
}));

type Props = Record<string, unknown> & { children?: unknown };
type Node = VNode<Props>;

function elements(node: unknown): Node[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (typeof node !== "object" || node === null) return [];
  const element = node as Node;
  return [element, ...elements(element.props.children)];
}

function screenOf(view: unknown): Node {
  return elements(view).find(
    (element) => (element.type as unknown) === Screen,
  )!;
}

function theme(token: string): string {
  const css = readFileSync("src/ui/styles/theme.css", "utf8");
  return new RegExp(`${token}:\\s*(#[0-9a-f]{6})`, "i").exec(css)![1]!;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

describe("unseen codex entries", () => {
  const css = readFileSync("src/ui/styles/t30.css", "utf8");

  test("use the muted text token instead of fading the card", () => {
    const rule = /\.codex-entry\.unseen\s*\{([^}]*)\}/.exec(css)![1]!;
    expect(rule.trim()).toBe("color: var(--text-2);");
    expect(css).not.toContain("opacity");
  });

  test("keep at least 4.5:1 contrast on the card", () => {
    const [text, card] = [theme("--text-2"), theme("--card")].map(luminance);
    expect((text! + 0.05) / (card! + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("initial focus of the report screens", () => {
  afterEach(() => void vi.unstubAllGlobals());

  function render(
    Component: typeof HistoryScreen,
    vm: Record<string, unknown>,
  ): unknown {
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: false }),
    });
    return Component({ vm: vm as unknown as AppVm, dispatch: vi.fn() });
  }

  test("history focuses the filter checkbox, its first control", () => {
    const view = render(HistoryScreen, { history: { runs: [] } });
    expect(screenOf(view).props.initialFocus ?? "primary").toBe("primary");
    const tree = elements(view);
    const controls = tree.filter(
      (element) => element.type === "input" || element.type === "button",
    );
    const primary = tree.find((element) => "data-primary" in element.props);
    expect(primary).toBe(controls[0]);
    expect(primary!.props.type).toBe("checkbox");
  });

  test("codex focuses the selected tab, its first control", () => {
    const codex = {
      seen: 0,
      total: 0,
      affixes: [],
      tabs: [{ id: "hostiles", label: "Quái", seen: 0, total: 0, sections: [] }],
    };
    const view = render(CodexScreen, { codex });
    expect(screenOf(view).props.initialFocus).toBe("tab");
  });
});
