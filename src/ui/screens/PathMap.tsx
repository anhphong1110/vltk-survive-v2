import { moveChoiceFocus } from "../components/arrowNav.ts";
import { NodeIcon } from "../components/nodeIcons.tsx";
import { Screen } from "../components/Screen.tsx";
import { Vitals } from "../components/Vitals.tsx";
import type { BranchVm } from "../../view-models/journey/pathMapVm.ts";
import type { ScreenViewProps } from "./TitleScreen.tsx";
import "../styles/journey.css";

function Branch({
  branch,
  onChoose,
}: {
  branch: BranchVm;
  onChoose: () => void;
}) {
  const rewardsId = `path-rewards-${branch.index}`;
  return (
    <li class="path-branch">
      <h2>
        Nhánh {branch.index} · {branch.name}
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
        data-primary={branch.index === 0 ? true : undefined}
        aria-label={`Chọn nhánh ${branch.index}: ${branch.name}`}
        aria-describedby={rewardsId}
        onClick={onChoose}
      >
        Chọn nhánh {branch.index}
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
      <ul
        class="path-branches"
        onKeyDown={(event) => moveChoiceFocus(event, ".path-choose")}
      >
        {map.branches.map((branch) => (
          <Branch
            key={branch.index}
            branch={branch}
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
