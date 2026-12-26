import type { SimContext, SkillCast } from "../definitions.ts";
import type { SkillForm } from "./forms.ts";

const FIRED = 0;
const LAST_CLOCK = 1;
export const FIRST_FREE_MEMORY = 2;
const CLOCK_EPSILON = 1e-6;

type PhasedCast = SkillCast & { readonly phaseSeconds: number };

export type FireBurst<Form extends SkillForm> = (
  ctx: SimContext,
  cast: SkillCast,
  form: Form,
  index: number,
) => void;

export function startBursts(cast: SkillCast): void {
  cast.memory[FIRED] = 0;
  cast.memory[LAST_CLOCK] = (cast as PhasedCast).phaseSeconds;
}

export function fireDueBursts<Form extends SkillForm>(
  ctx: SimContext,
  cast: SkillCast,
  form: Form,
  count: number,
  intervalSeconds: number,
  fire: FireBurst<Form>,
): void {
  const clock = (cast as PhasedCast).phaseSeconds;
  const step = clock - cast.memory[LAST_CLOCK]!;
  cast.memory[LAST_CLOCK] = clock;
  const isLastActiveTick = clock + step + CLOCK_EPSILON >= form.activeSeconds;
  for (let index = cast.memory[FIRED]!; index < count; index += 1) {
    const due = clock + CLOCK_EPSILON >= index * intervalSeconds;
    if (!due && !isLastActiveTick) return;
    cast.memory[FIRED] = index + 1;
    fire(ctx, cast, form, index);
  }
}
