import type { ForgeTab } from "../../view-models/shop/shopForgeVm.ts";
import { CampHeader } from "../components/CampHeader.tsx";
import { PriceButton } from "../components/PriceButton.tsx";
import { Screen } from "../components/Screen.tsx";
import { SkillTreeButton } from "../components/SkillTreeButton.tsx";
import { Tabs } from "../components/Tabs.tsx";
import { EnhanceTab } from "../forge/EnhanceTab.tsx";
import type { ForgeTabProps } from "../forge/forgeProps.ts";
import { GemTab } from "../forge/GemTab.tsx";
import { ReforgeChoice } from "../forge/ReforgeChoice.tsx";
import { TemperTab } from "../forge/TemperTab.tsx";
import type { ScreenViewProps } from "./TitleScreen.tsx";
import "../styles/inventory.css";
import "../styles/shopForge.css";
import "../styles/forge.css";

const FORGE_TABS = [
  { id: "enhance", label: "Cường hóa" },
  { id: "gems", label: "Khảm ngọc" },
  { id: "temper", label: "Tái luyện & Đổi hành" },
] as const;

const TAB_VIEWS: Readonly<Record<ForgeTab, typeof EnhanceTab>> = {
  enhance: EnhanceTab,
  gems: GemTab,
  temper: TemperTab,
};

function ForgeFooter({
  forge,
  skillPoints,
  dispatch,
}: ForgeTabProps & { skillPoints: number }) {
  return (
    <footer class="actions camp-footer">
      <PriceButton
        label="Quay lại Tiệm"
        blocked={forge.leaveBlocked}
        onClick={() => dispatch({ type: "enterShop" })}
      />
      <SkillTreeButton points={skillPoints} dispatch={dispatch} />
      <PriceButton
        label={`Vào ải ${forge.nextStage}`}
        primary
        blocked={forge.leaveBlocked}
        onClick={() => dispatch({ type: "nextWave" })}
      />
    </footer>
  );
}

export function ForgeScreen({ vm, dispatch }: ScreenViewProps) {
  const forge = vm.forge;
  if (!forge) return null;
  const View = TAB_VIEWS[forge.tab];
  return (
    <Screen label="Lò Rèn" variant="forge" initialFocus="tab">
      <CampHeader
        title="Lò Rèn"
        subtitle={`Chuẩn bị cho ải ${forge.nextStage}`}
        gold={forge.gold}
        dispatch={dispatch}
      />
      <div class="camp-body">
        {forge.pending && (
          <ReforgeChoice
            pending={forge.pending}
            saveError={vm.error}
            onKeep={(keep) => dispatch({ type: "resolveReforge", keep })}
            onRetrySave={() => dispatch({ type: "retrySave" })}
          />
        )}
        <Tabs
          label="Công việc trong lò"
          tabs={FORGE_TABS}
          active={forge.tab}
          onSelect={(tab) =>
            dispatch({ type: "selectForge", patch: { tab } })
          }
        >
          <View key={forge.tab} forge={forge} dispatch={dispatch} />
        </Tabs>
      </div>
      <ForgeFooter
        forge={forge}
        skillPoints={vm.skillPoints}
        dispatch={dispatch}
      />
    </Screen>
  );
}
