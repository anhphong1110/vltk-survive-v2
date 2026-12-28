import { moveChoiceFocus } from "../components/arrowNav.ts";
import { NodeIcon } from "../components/nodeIcons.tsx";
import { Screen } from "../components/Screen.tsx";
import { SkillTreeButton } from "../components/SkillTreeButton.tsx";
import { Vitals } from "../components/Vitals.tsx";
import type { BranchVm } from "../../view-models/journey/pathMapVm.ts";
import type { ScreenViewProps } from "./TitleScreen.tsx";
import "../styles/journey.css";

function Branch({
  branch,
  position,
  onChoose,
}: {
  branch: BranchVm;
  position: number;
  onChoose: () => void;
}) {
  const rewardsId = `path-rewards-${branch.index}`;
  return (
    <li class="path-branch">
      <h2>
        Nhánh {position} · {branch.name}
      </h2>
      <p class="path-density">
        <NodeIcon id={branch.morphology.icon} /> Mật độ:{" "}
        {branch.morphology.label}
      </p>
      <ul class="path-rewards" id={rewardsId}>
        {branch.rewards.map((reward) => (
          <li key={reward.icon}>
            <NodeIcon id={reward.icon} />
            <span>{reward.text}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        class="path-choose"
        data-primary={position === 0 ? true : undefined}
        aria-label={`Chọn nhánh ${position}: ${branch.name}`}
        aria-describedby={rewardsId}
        onClick={onChoose}
      >
        Chọn nhánh {position}
      </button>
    </li>
  );
}

export function PathMapScreen({ vm, dispatch }: ScreenViewProps) {
  const map = vm.pathMap;
  if (!map) return null;
  return (
    <Screen label="Chọn đường" variant="path" noBack>
      <h1>
        Chọn đường{" "}
        <small>
          {map.waves} → {map.destination}
        </small>
      </h1>
      <Vitals vitals={map} />
      <div class="path-skill">
        <SkillTreeButton points={vm.skillPoints} dispatch={dispatch} />
      </div>
      <ul
        class="path-branches"
        onKeyDown={(event) => moveChoiceFocus(event, ".path-choose")}
      >
        {map.branches.map((branch, position) => (
          <Branch
            key={branch.index}
            branch={branch}
            position={position}
            onChoose={() =>
              dispatch({ type: "chooseRoute", branchIndex: branch.index })
            }
          />
        ))}
      </ul>
      <p class="path-destination">
        <NodeIcon id="boss" /> Đích chung: {map.destination}
      </p>
    </Screen>
  );
}
