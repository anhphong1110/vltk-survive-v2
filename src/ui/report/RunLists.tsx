import type {
  SkillCardVm,
  StageMark,
  StageTimesVm,
} from "../../view-models/runSummaryVm.ts";

const MARK_TEXT: Readonly<Record<NonNullable<StageMark>, string>> = {
  fastest: "Nhanh nhất",
  slowest: "Chậm nhất",
  defeated: "Bại trận",
};

export function StageList({ times }: { times: StageTimesVm }) {
  return (
    <ul class="build-list">
      {times.stages.map((stage) => (
        <li key={stage.wave} class={stage.mark ? `mark-${stage.mark}` : ""}>
          <span>Ải {stage.wave}</span>
          <span>
            {stage.mark && <small>{MARK_TEXT[stage.mark]} · </small>}
            {stage.time}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function SkillName({ skill }: { skill: SkillCardVm }) {
  return (
    <span class={`report-skill element-${skill.element.id}`}>
      <span class="report-element">{skill.element.name}</span> {skill.name}
      {skill.variant && <small> · {skill.variant}</small>}
    </span>
  );
}

export function SkillList({ skills }: { skills: readonly SkillCardVm[] }) {
  return (
    <ul class="build-list">
      {skills.map((skill) => (
        <li key={skill.skillId}>
          <SkillName skill={skill} />
          {skill.level > 0 && <span>Cấp {skill.level}</span>}
        </li>
      ))}
    </ul>
  );
}
