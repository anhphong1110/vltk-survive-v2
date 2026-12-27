import { codexVm, type CodexVm } from "../codex/codexVm.ts";
import type { GameSaves } from "./gameSaves.ts";
import { historyVm, type HistoryVm } from "../report/historyVm.ts";
import type { Screen } from "./screenFlow.ts";
import { sectSelectVm, type SectCardVm } from "./sectSelectVm.ts";

export interface MenuVms {
  readonly sects: readonly SectCardVm[] | null;
  readonly codex: CodexVm | null;
  readonly history: HistoryVm | null;
}

export const NO_MENU: MenuVms = { sects: null, codex: null, history: null };

export function menuVms(screen: Screen, saves: GameSaves): MenuVms {
  switch (screen) {
    case "sectSelect":
      return { ...NO_MENU, sects: sectSelectVm(saves.loadMeta()) };
    case "codex":
      return {
        ...NO_MENU,
        codex: codexVm(
          saves.loadCodex(),
          saves.loadMeta(),
          saves.loadHistory(),
        ),
      };
    case "history":
      return { ...NO_MENU, history: historyVm(saves.loadHistory()) };
    default:
      return NO_MENU;
  }
}
