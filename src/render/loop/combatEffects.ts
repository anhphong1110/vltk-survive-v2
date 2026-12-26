import { ELEMENTS, type ElementId } from "../../contracts/elements.ts";
import type { SimEvent } from "../../contracts/simEvents.ts";
import type { HeroSnapshot } from "../../contracts/snapshot.ts";
import type { SkillRegistry } from "../../sim/registries.ts";
import type { RenderEngine } from "../engine.ts";

const HIT_RADIUS_SU = 26;
const KILL_RADIUS_SU = 44;
const HERO_HIT_RADIUS_SU = 40;
const DASH_RADIUS_SU = 32;
const HIT_BURST_MS = 180;

export function showCombatEffect(
  engine: RenderEngine,
  skills: SkillRegistry,
  hero: Readonly<HeroSnapshot>,
  event: SimEvent,
  nowMs: number,
): void {
  const burst = (
    x: number,
    z: number,
    radius: number,
    element: ElementId,
    durationMs?: number,
  ): void =>
    engine.spawnBurst(
      x,
      z,
      radius,
      ELEMENTS.indexOf(element),
      nowMs,
      durationMs,
    );

  switch (event.type) {
    case "enemyDamaged":
      burst(event.x, event.z, HIT_RADIUS_SU, event.element, HIT_BURST_MS);
      break;
    case "enemyKilled":
      burst(event.x, event.z, KILL_RADIUS_SU, "kim");
      break;
    case "heroDamaged":
      burst(hero.x, hero.z, HERO_HIT_RADIUS_SU, "hoa");
      break;
    case "heroDashed":
      burst(event.x, event.z, DASH_RADIUS_SU, "thuy");
      break;
    case "skillPhaseStarted": {
      if (event.phase !== "active") break;
      const { aoeRadius, element } = skills.get(event.skillId);
      if (aoeRadius !== null) burst(event.x, event.z, aoeRadius, element);
      break;
    }
  }
}
