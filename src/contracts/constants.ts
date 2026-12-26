export const SU_PER_WORLD_UNIT = 50;
export const SIM_TICK_HZ = 60;
export const FIXED_DT_SECONDS = 1 / SIM_TICK_HZ;

export const ARENA_HALF_WIDTH_SU = 1200;
export const ARENA_HALF_DEPTH_SU = 1200;

export interface ArenaBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const ARENA_BOUNDS: ArenaBounds = {
  minX: -ARENA_HALF_WIDTH_SU,
  maxX: ARENA_HALF_WIDTH_SU,
  minZ: -ARENA_HALF_DEPTH_SU,
  maxZ: ARENA_HALF_DEPTH_SU,
};

export const MAX_ACTIVE_ENEMIES = 80;
export const MAX_ACTIVE_PROJECTILES = 100;
export const MAX_ACTIVE_TELEGRAPHS = 32;
export const MAX_ACTIVE_FIELDS = 32;
export const MAX_ACTIVE_PICKUPS = 256;

export const TOTAL_WAVES = 30;
export const MIN_WAVE_SECONDS = 60;
export const MAX_WAVE_SECONDS = 180;

export const PERFORMANCE_TARGETS = {
  maxSimStepMs: 4,
  maxDrawCalls: 100,
  minDesktopFps: 60,
  minMobileFps: 35,
  maxSkinnedMeshes: 3,
  maxTransparentLayers: 3,
} as const;

export const HUD_UPDATE_HZ = { min: 10, max: 15 } as const;

export function suToWorldUnits(su: number): number {
  return su / SU_PER_WORLD_UNIT;
}

export function worldUnitsToSu(worldUnits: number): number {
  return worldUnits * SU_PER_WORLD_UNIT;
}
