import type { SfxId, SfxTier } from "./types.ts";

export interface SfxSpec {
  readonly tier: SfxTier;
  readonly durationMs: number;
  readonly cooldownMs: number;
  readonly maxVoices: number;
  readonly pitchJitter: number;
  readonly ducks: boolean;
}

function spec(
  tier: SfxTier,
  durationMs: number,
  limits: Partial<Omit<SfxSpec, "tier" | "durationMs">> = {},
): SfxSpec {
  return {
    tier,
    durationMs,
    cooldownMs: 0,
    maxVoices: 2,
    pitchJitter: 0,
    ducks: false,
    ...limits,
  };
}

export const SFX_SPECS: Readonly<Record<SfxId, SfxSpec>> = {
  telegraph: spec(1, 550, { cooldownMs: 100, maxVoices: 3, ducks: true }),
  bossPhase: spec(1, 1400, { ducks: true }),
  lowHp: spec(1, 650, { cooldownMs: 2000, maxVoices: 1, ducks: true }),
  shieldBreak: spec(1, 600, { ducks: true }),
  heroDied: spec(1, 1600, { maxVoices: 1, ducks: true }),
  levelUp: spec(2, 800, { ducks: true }),
  dropCommon: spec(2, 260),
  dropRare: spec(2, 550),
  dropLegendary: spec(2, 1600, { ducks: true }),
  shopBuy: spec(2, 300),
  forgeEnhance: spec(2, 600),
  gemSocket: spec(2, 500),
  gold: spec(2, 160, { cooldownMs: 40, maxVoices: 4 }),
  uiTest: spec(2, 220, { maxVoices: 1 }),
  waveStart: spec(2, 220, { cooldownMs: 500, maxVoices: 1 }),
  crit: spec(3, 200, { cooldownMs: 70, maxVoices: 3 }),
  kill: spec(3, 240, { cooldownMs: 60, maxVoices: 3, pitchJitter: 0.05 }),
  hit: spec(3, 110, { cooldownMs: 50, maxVoices: 3, pitchJitter: 0.05 }),
};
