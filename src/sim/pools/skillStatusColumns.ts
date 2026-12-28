import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";
import { DotColumns } from "./dotColumns.ts";

export class SkillStatusColumns {
  readonly numbSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly numbRate = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly armorShred = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly scorch = new DotColumns();
  readonly scorchStacks = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly struckDamage = new Float64Array(MAX_ACTIVE_ENEMIES);
  readonly sealSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly sealDelay = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly sealDamage = new Float64Array(MAX_ACTIVE_ENEMIES);
  readonly sealAccum = new Float64Array(MAX_ACTIVE_ENEMIES);
  readonly sealEcho = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly sealBasePct = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly sealCounterPct = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly sealCounterElement = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly sealCast = new Uint32Array(MAX_ACTIVE_ENEMIES);
  readonly sealRadius = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly sealSpread = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly sealSpreadPct = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly stormSeconds = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly stormDamage = new Float64Array(MAX_ACTIVE_ENEMIES);
  readonly stormRange = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly columns = [
    this.numbSeconds,
    this.numbRate,
    this.armorShred,
    ...this.scorch.columns,
    this.scorchStacks,
    this.struckDamage,
    this.sealSeconds,
    this.sealDelay,
    this.sealDamage,
    this.sealAccum,
    this.sealEcho,
    this.sealBasePct,
    this.sealCounterPct,
    this.sealCounterElement,
    this.sealCast,
    this.sealRadius,
    this.sealSpread,
    this.sealSpreadPct,
    this.stormSeconds,
    this.stormDamage,
    this.stormRange,
  ] as const;
}
