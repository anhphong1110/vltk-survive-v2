import { MAX_ACTIVE_ENEMIES } from "../../contracts/constants.ts";

export class DotColumns {
  readonly damage = new Float64Array(MAX_ACTIVE_ENEMIES);
  readonly ticks = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly timer = new Float32Array(MAX_ACTIVE_ENEMIES);
  readonly skill = new Int16Array(MAX_ACTIVE_ENEMIES);
  readonly element = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly columns = [
    this.damage,
    this.ticks,
    this.timer,
    this.skill,
    this.element,
  ] as const;
}
