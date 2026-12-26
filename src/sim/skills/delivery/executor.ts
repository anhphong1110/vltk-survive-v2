import type { SkillDelivery } from "../../../data/schema.ts";
import type { SimContext, SkillCast } from "../../definitions.ts";
import type { DeliveryOf, SkillForm } from "../forms.ts";

export interface DeliveryExecutor<
  Kind extends SkillDelivery["kind"] = SkillDelivery["kind"],
> {
  activate(
    ctx: SimContext,
    cast: SkillCast,
    form: SkillForm<DeliveryOf<Kind>>,
  ): void;
  activeTick?(
    ctx: SimContext,
    cast: SkillCast,
    form: SkillForm<DeliveryOf<Kind>>,
  ): void;
  carrierTick?(
    ctx: SimContext,
    projectileSlot: number,
    form: SkillForm<DeliveryOf<Kind>>,
  ): void;
}
