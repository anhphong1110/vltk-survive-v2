import { ELEMENTS, type ElementId } from "../../contracts/elements.ts";
import type { SimEvent } from "../../contracts/simEvents.ts";
import type { HeroSnapshot } from "../../contracts/snapshot.ts";
import type { SettingsSave } from "../../contracts/storage.ts";
import type { SkillRegistry } from "../../sim/registries.ts";
import type { RenderEngine } from "../engine.ts";
import { DEFAULT_BURST_MS } from "../instancing/burstBatch.ts";

const HIT_RADIUS_SU = 26;
const KILL_RADIUS_SU = 44;
const HERO_HIT_RADIUS_SU = 40;
const DASH_RADIUS_SU = 32;
const HIT_BURST_MS = 180;

interface BurstProfile {
  readonly combatBursts: boolean;
  readonly radiusScale: number;
  readonly durationScale: number;
}

const BURST_PROFILES: Readonly<
  Record<SettingsSave["graphicsQuality"], BurstProfile>
> = {
  low: { combatBursts: false, radiusScale: 1, durationScale: 1 },
  medium: { combatBursts: true, radiusScale: 1, durationScale: 1 },
  high: { combatBursts: true, radiusScale: 1.25, durationScale: 1.4 },
};

function spawnElementBurst(
  engine: RenderEngine,
  nowMs: number,
  x: number,
  z: number,
  radius: number,
  element: ElementId,
  durationMs?: number,
): void {
  engine.spawnBurst(
    x,
    z,
    radius,
    ELEMENTS.indexOf(element),
    nowMs,
    durationMs,
  );
}

export function showCombatEffect(
  engine: RenderEngine,
  skills: SkillRegistry,
  hero: Readonly<HeroSnapshot>,
  event: SimEvent,
  nowMs: number,
  quality: SettingsSave["graphicsQuality"] = "medium",
): void {
  const profile = BURST_PROFILES[quality];
  if (
    !profile.combatBursts &&
    (event.type === "enemyDamaged" || event.type === "enemyKilled")
  ) {
    return;
  }
  switch (event.type) {
    case "enemyDamaged":
      spawnElementBurst(
        engine,
        nowMs,
        event.x,
        event.z,
        HIT_RADIUS_SU * profile.radiusScale,
        event.element,
        HIT_BURST_MS * profile.durationScale,
      );
      break;
    case "enemyKilled":
      spawnElementBurst(
        engine,
        nowMs,
        event.x,
        event.z,
        KILL_RADIUS_SU * profile.radiusScale,
        "kim",
        DEFAULT_BURST_MS * profile.durationScale,
      );
      break;
    case "heroDamaged":
      spawnElementBurst(
        engine,
        nowMs,
        hero.x,
        hero.z,
        HERO_HIT_RADIUS_SU,
        "hoa",
      );
      break;
    case "heroDashed":
      spawnElementBurst(
        engine,
        nowMs,
        event.x,
        event.z,
        DASH_RADIUS_SU,
        "thuy",
      );
      break;
    case "skillPhaseStarted": {
      if (event.phase !== "active") break;
      const { aoeRadius, element } = skills.get(event.skillId);
      if (aoeRadius !== null) {
        spawnElementBurst(
          engine,
          nowMs,
          event.x,
          event.z,
          aoeRadius,
          element,
        );
      }
      break;
    }
  }
}
