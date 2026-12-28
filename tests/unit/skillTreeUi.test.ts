import { Fragment, type VNode } from "preact";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { skillVariantId, type RunState } from "../../src/contracts/index.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";
import { createSaveStore, MemoryStorageAdapter } from "../../src/save/index.ts";
import {
  createGameContent,
  createSimulatedGear,
  Run,
} from "../../src/sim/index.ts";
import { SkillTreeButton } from "../../src/ui/components/SkillTreeButton.tsx";
import { GearShortcut } from "../../src/ui/hud/GearShortcut.tsx";
import { ForgeScreen } from "../../src/ui/screens/Forge.tsx";
import { PathMapScreen } from "../../src/ui/screens/PathMap.tsx";
import { ShopScreen } from "../../src/ui/screens/Shop.tsx";
import { SkillTreeScreen } from "../../src/ui/screens/SkillTreeScreen.tsx";
import { usePadCommands } from "../../src/ui/skillTree/skillTreeDom.ts";
import {
  AppModel,
  type AppAction,
} from "../../src/view-models/app/appModel.ts";
import { routeOfferAfter } from "../../src/rules/routes.ts";
import { runState, SEED } from "./runState.fixtures.ts";

const hooks = vi.hoisted(() => ({
  reducer: null as { state: unknown } | null,
  runEffects: false,
}));

vi.mock("preact/hooks", () => ({
  useId: () => "id",
  useMemo: <T>(create: () => T) => create(),
  useRef: <T>(current: T) => ({ current }),
  useState: <T>(initial: T | (() => T)) => [
    typeof initial === "function" ? (initial as () => T)() : initial,
    () => undefined,
  ],
  useReducer: <S, E, A>(
    reducer: (state: S, event: E) => S,
    argument: A,
    init: (argument: A) => S,
  ) => {
    hooks.reducer ??= { state: init(argument) };
    const store = hooks.reducer;
    const send = (event: E) => {
      store.state = reducer(store.state as S, event);
    };
    return [store.state, send];
  },
  useEffect: (effect: () => unknown) => {
    if (hooks.runEffects) effect();
  },
  useLayoutEffect: () => undefined,
}));

const STATS = { autoAim: true, fps: 60, drawCalls: 0 };
const content = createGameContent();
const loadout = createSimulatedGear(content);
let clock = 0;

beforeEach(() => {
  hooks.reducer = null;
  hooks.runEffects = false;
  clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.stubGlobal("window", {
    matchMedia: () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
});

function createApp(overrides: Partial<RunState>) {
  const session = new WaveSession(1, loadout);
  const store = createSaveStore(new MemoryStorageAdapter());
  const model = new AppModel({
    session,
    store,
    touch: false,
    nextSeed: () => 11,
    applyAutoAim: () => {},
  });
  const restore = runState(overrides);
  const run = new Run({ seed: SEED, content, loadout, restore });
  store.save("runInProgress", run.checkpoint());
  model.dispatch({ type: "continue" });
  const vm = () => model.view(STATS);
  const dispatch = (action: AppAction) => {
    model.dispatch(action);
  };
  const saved = () => store.load("runInProgress").data!;
  return { session, saved, vm, dispatch };
}

function hero(overrides: Partial<RunState["hero"]> = {}): RunState["hero"] {
  return { ...runState().hero, unspentSkillPoints: 2, ...overrides };
}

type Node = VNode<Record<string, unknown> & { children?: unknown }>;

function elements(node: unknown): Node[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (typeof node !== "object" || node === null) return [];
  const { type, props } = node as Node;
  if (typeof type === "function") {
    if (type === Fragment) return elements(props.children);
    return elements((type as (input: unknown) => unknown)(props));
  }
  return [node as Node, ...elements(props.children)];
}

function text(node: unknown): string {
  if (Array.isArray(node)) return node.map(text).join("");
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (typeof node !== "object" || node === null) return "";
  return text((node as Node).props.children);
}

function click(node: Node): void {
  (node.props.onClick as () => void)();
}

function screenOf(app: ReturnType<typeof createApp>) {
  const all = () =>
    elements(SkillTreeScreen({ vm: app.vm(), dispatch: app.dispatch }));
  const buttons = () => all().filter((node) => node.type === "button");
  const button = (label: string) =>
    buttons().find((node) => text(node) === label);
  const press = (label: string) => {
    const target = button(label);
    if (!target) throw new Error(`no button ${label}`);
    clock += 300;
    click(target);
  };
  const labelled = (label: string) =>
    buttons().find((node) =>
      String(node.props["aria-label"]).startsWith(label),
    )!;
  return { all, buttons, button, press, labelled, text: () => text(all()) };
}

const INTERMISSIONS = [
  ["pathMap", PathMapScreen, { wave: 2, routeOffer: routeOfferAfter(2) }],
  ["shop", ShopScreen, {}],
  ["forge", ForgeScreen, {}],
] as const;

describe("skill tree entry", () => {
  test.each(INTERMISSIONS)(
    "opens from %s and returns to it",
    (phase, Screen, overrides) => {
      const app = createApp({ phase, hero: hero(), ...overrides });
      const before = app.vm();
      const entry = elements(
        Screen({ vm: before, dispatch: app.dispatch }),
      ).find((node) => String(node.props.class).startsWith("skill-entry "))!;

      expect(entry.props.class).toBe("skill-entry has-points");
      expect(text(entry)).toBe("Kỹ năng+2");
      click(entry);
      expect(app.vm().overlay).toBe("skillTree");
      expect(app.vm().skillTree?.points).toBe(2);
      expect(app.vm().pause).toBeNull();

      app.dispatch({ type: "back" });
      expect(app.vm().overlay).toBeNull();
      expect(app.vm().skillTree).toBeNull();
      expect(app.vm()[phase]).not.toBeNull();
    },
  );

  test("shows no badge without unspent points", () => {
    const entry = elements(
      SkillTreeButton({ points: 0, dispatch: () => undefined }),
    );
    expect(text(entry[0])).toBe("Kỹ năng");
    expect(entry[0]!.props.class).toBe("skill-entry");
  });

  test("never opens during combat and keeps a static HUD badge", () => {
    const app = createApp({ phase: "shop", hero: hero() });
    app.dispatch({ type: "nextWave" });
    app.dispatch({ type: "openSkillTree" });

    expect(app.vm().overlay).toBeNull();
    expect(app.vm().hud?.skillPoints).toBe(2);

    const badge = elements(
      GearShortcut({
        legendaries: [],
        touch: false,
        skillPoints: 2,
        onInventory: () => undefined,
      }),
    ).find((node) => node.props.class === "hud-skill-points")!;
    expect(badge.type).toBe("span");
    expect(text(badge)).toBe("+2");
    expect(badge.props.onClick).toBeUndefined();
    expect(badge.props.tabIndex).toBeUndefined();
  });
});

describe("skill tree screen", () => {
  const open = (overrides: Partial<RunState["hero"]> = {}) => {
    const app = createApp({ phase: "shop", hero: hero(overrides) });
    app.dispatch({ type: "openSkillTree" });
    return { app, screen: screenOf(app) };
  };
  const skill = (app: ReturnType<typeof createApp>, id: string) =>
    app.session.run.hero.activeSkills.find((s) => s.skillId === id);

  test("spends a point only after the second, explicit tap", () => {
    const { app, screen } = open();

    screen.press("+1 điểm");
    expect(skill(app, "lienLoi")?.level).toBe(1);
    expect(screen.text()).toContain("Không hoàn lại được");

    screen.press("Hủy");
    expect(screen.button("Xác nhận · Không hoàn lại")).toBeUndefined();

    screen.press("+1 điểm");
    screen.press("Xác nhận · Không hoàn lại");
    expect(skill(app, "lienLoi")?.level).toBe(2);
    expect(app.session.run.hero.unspentSkillPoints).toBe(1);
    expect(app.saved().hero.unspentSkillPoints).toBe(1);
    expect(screen.text().toLowerCase()).not.toContain("tẩy");
  });

  test("ignores a confirm tap that lands as the prompt opens", () => {
    const { app, screen } = open();
    screen.press("+1 điểm");

    click(screen.button("Xác nhận · Không hoàn lại")!);

    expect(skill(app, "lienLoi")?.level).toBe(1);
  });

  test("locks an active variant through the same two taps", () => {
    const { app, screen } = open({
      activeSkills: [{ skillId: "lienLoi", level: 3, variantId: null }],
    });
    expect(screen.button("+1 điểm")).toBeUndefined();

    screen.press("Chọn nhánh B");
    expect(skill(app, "lienLoi")?.level).toBe(3);
    screen.press("Khóa nhánh B · Không hoàn lại");

    expect(skill(app, "lienLoi")).toMatchObject({
      level: 4,
      variantId: skillVariantId("lienLoi", "b"),
    });
  });

  test("never autofocuses a disabled variant button", () => {
    const { screen } = open({
      unspentSkillPoints: 0,
      activeSkills: [{ skillId: "lienLoi", level: 3, variantId: null }],
    });

    expect(screen.button("Chọn nhánh A")!.props.disabled).toBe(true);
    const autofocused = screen
      .all()
      .filter((node) => node.props["data-autofocus"]);
    expect(autofocused).toEqual([]);
  });

  test("swaps a reserve skill into a chosen slot and persists it", () => {
    const actives = ["lienLoi", "loiTruongTran", "loiTrong", "thienLoiVong"];
    const { app, screen } = open({
      activeSkills: actives.map((skillId) => ({
        skillId,
        level: 1,
        variantId: null,
      })) as RunState["hero"]["activeSkills"],
      reserveActiveSkills: [
        { skillId: "lietDiaChan", level: 2, variantId: null },
      ],
    });
    const reserve = screen
      .buttons()
      .find((node) =>
        String(node.props["aria-label"]).includes("dự bị, cấp 2"),
      )!;
    click(reserve);
    expect(screen.labelled("Thay ô 2").props.disabled).toBe(false);
    expect(screen.labelled("Thay ô Q")).toBeUndefined();

    click(screen.labelled("Thay ô 2"));
    screen.press("Đổi chiêu");

    expect(app.session.run.hero.activeSkills[1]).toMatchObject({
      skillId: "lietDiaChan",
      level: 2,
    });
    expect(app.saved().hero.activeSkills[1]?.skillId).toBe("lietDiaChan");
    app.dispatch({ type: "back" });
    app.dispatch({ type: "nextWave" });
    expect(app.vm().hud?.skills[1]?.skillId).toBe("lietDiaChan");
  });

  test("closes on its close button and routes gamepad events", () => {
    const { app, screen } = open();
    click(screen.labelled("Quay lại Tiệm"));
    expect(app.vm().overlay).toBeNull();

    const target = new EventTarget() as HTMLDivElement;
    const commands: string[] = [];
    hooks.runEffects = true;
    usePadCommands({ current: target }, (command) => {
      commands.push(command);
      return true;
    });
    const events = [
      new CustomEvent("padmove", { detail: "left", cancelable: true }),
      new CustomEvent("padshoulder", { detail: -1, cancelable: true }),
      new CustomEvent("padsecondary", { cancelable: true }),
    ];
    for (const event of events) target.dispatchEvent(event);
    expect(commands).toEqual(["left", "prev", "swap"]);
    expect(events.every((event) => event.defaultPrevented)).toBe(true);
  });
});
