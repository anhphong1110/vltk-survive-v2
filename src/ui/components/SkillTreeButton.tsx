import type { AppAction } from "../../view-models/app/appModel.ts";

export function SkillTreeButton({
  points,
  dispatch,
}: {
  points: number;
  dispatch: (action: AppAction) => void;
}) {
  return (
    <button
      type="button"
      class={`skill-entry${points > 0 ? " has-points" : ""}`}
      aria-label={
        points > 0 ? `Kỹ năng, ${points} điểm chưa dùng` : "Kỹ năng"
      }
      onClick={() => dispatch({ type: "openSkillTree" })}
    >
      Kỹ năng
      {points > 0 && <span class="skill-entry-badge">+{points}</span>}
    </button>
  );
}
