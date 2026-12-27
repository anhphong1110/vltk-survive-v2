import type { SkillPhase } from "../../contracts/skills.ts";
import type { ActiveSkillDefinition } from "../definitions.ts";
import type { EventRecord } from "../pools/eventQueue.ts";
import type { SkillSlot } from "../skillSlot.ts";
import type { SimRuntime } from "../state.ts";
import { coneRadius } from "./delivery/cone.ts";

export type CastAnnouncement = EventRecord<"skillPhaseStarted">;

export function announceCast(
  rt: SimRuntime,
  slot: SkillSlot<ActiveSkillDefinition>,
  phase: SkillPhase,
): CastAnnouncement {
  const event = rt.events.emit("skillPhaseStarted");
  event.skillId = slot.definition.id;
  event.phase = phase;
  event.x = rt.snapshot.hero.x;
  event.z = rt.snapshot.hero.z;
  event.facingRadians = slot.facingRadians;
  event.targetX = slot.targetX;
  event.targetZ = slot.targetZ;
  const delivery = slot.definition.formFor?.(slot).delivery;
  event.radiusScale =
    delivery?.kind === "nova"
      ? slot.radiusScale * slot.rangeScale
      : slot.radiusScale;
  const halfAngle = delivery?.halfAngleRadians ?? 0;
  event.coneHalfAngleRadians = halfAngle;
  event.range = halfAngle > 0 ? coneRadius(slot, delivery?.radius ?? 0) : 0;
  return event;
}

export function activateCast(
  rt: SimRuntime,
  slot: SkillSlot<ActiveSkillDefinition>,
  announcement: CastAnnouncement,
): void {
  slot.impactX = slot.targetX;
  slot.impactZ = slot.targetZ;
  slot.definition.onActivate(rt, slot);
  announcement.targetX = slot.impactX;
  announcement.targetZ = slot.impactZ;
}
