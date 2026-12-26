import { simulatedGearLoadout } from "../../src/rules/simulatedGear.ts";
import type { GearInjector } from "./types.ts";

export const powerCurveInjector: GearInjector = (request) =>
  simulatedGearLoadout(
    request.wave,
    request.profile,
    request.baseStats,
    request.unitDps(),
  );
