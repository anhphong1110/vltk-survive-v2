import type { VNode } from "preact";
import { afterEach, describe, expect, test, vi } from "vitest";
import { RestModal } from "../../src/ui/components/RestModal.tsx";
import type { AppVm } from "../../src/view-models/app/appModel.ts";

vi.mock("preact/hooks", () => ({
  useRef: <T>(current: T) => ({ current }),
  useLayoutEffect: () => undefined,
}));

type Node = VNode<Record<string, unknown> & { children?: unknown }>;

function elements(node: unknown): Node[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (typeof node !== "object" || node === null) return [];
  const element = node as Node;
  return [element, ...elements(element.props.children)];
}

describe("rest modal open guard", () => {
  afterEach(() => void vi.restoreAllMocks());

  test("ignores a click in the first 250ms after opening", () => {
    const clock = vi.spyOn(performance, "now").mockReturnValue(1000);
    const dispatch = vi.fn();
    const option = { choice: "recover", label: "", gain: "", preview: "" };
    const vm = { rest: { options: [{ ...option, blocked: null }] } };
    const view = RestModal({ vm: vm as unknown as AppVm, dispatch });
    const button = elements(view).find(({ type }) => type === "button")!;
    const click = button.props.onClick as () => void;

    clock.mockReturnValue(1249);
    click();
    expect(dispatch).not.toHaveBeenCalled();

    clock.mockReturnValue(1250);
    click();
    expect(dispatch).toHaveBeenCalledWith({
      type: "takeRest",
      choice: "recover",
    });
  });
});
