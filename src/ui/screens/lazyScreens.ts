import { lazyScreen } from "../lazy/lazyScreen.tsx";

export const CodexScreen = lazyScreen(() =>
  import("./CodexScreen.tsx").then((module) => module.CodexScreen),
);
export const CreditsScreen = lazyScreen(() =>
  import("./CreditsScreen.tsx").then((module) => module.CreditsScreen),
);
export const EventModal = lazyScreen(() =>
  import("../components/EventModal.tsx").then((module) => module.EventModal),
);
export const ForgeScreen = lazyScreen(() =>
  import("./Forge.tsx").then((module) => module.ForgeScreen),
);
export const HistoryScreen = lazyScreen(() =>
  import("./HistoryScreen.tsx").then((module) => module.HistoryScreen),
);
export const InventoryScreen = lazyScreen(() =>
  import("./InventoryScreen.tsx").then((module) => module.InventoryScreen),
);
export const PathMapScreen = lazyScreen(() =>
  import("./PathMap.tsx").then((module) => module.PathMapScreen),
);
export const RestModal = lazyScreen(() =>
  import("../components/RestModal.tsx").then((module) => module.RestModal),
);
export const ResultScreen = lazyScreen(() =>
  import("./ResultScreen.tsx").then((module) => module.ResultScreen),
);
export const SettingsScreen = lazyScreen(() =>
  import("./SettingsScreen.tsx").then((module) => module.SettingsScreen),
);
export const ShopScreen = lazyScreen(() =>
  import("./Shop.tsx").then((module) => module.ShopScreen),
);
export const SkillTreeScreen = lazyScreen(() =>
  import("./SkillTreeScreen.tsx").then((module) => module.SkillTreeScreen),
);

const PRELOAD_DELAY_MS = 1500;

function preloadScreens(): void {
  for (const screen of [
    CodexScreen,
    CreditsScreen,
    EventModal,
    ForgeScreen,
    HistoryScreen,
    InventoryScreen,
    PathMapScreen,
    RestModal,
    ResultScreen,
    SettingsScreen,
    ShopScreen,
    SkillTreeScreen,
  ]) {
    screen.preload().catch(() => undefined);
  }
}

export function schedulePreload(): () => void {
  const pending = setTimeout(preloadScreens, PRELOAD_DELAY_MS);
  return () => clearTimeout(pending);
}
