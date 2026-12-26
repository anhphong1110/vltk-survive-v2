import type { TelegraphShape } from "../contracts/combat.ts";
import type { TelegraphSpec } from "./schema.ts";

export function selfTelegraph(
  shape: TelegraphShape,
  durationSeconds: number,
  count = 1,
  staggerSeconds = 0,
): TelegraphSpec {
  return {
    shape,
    durationSeconds,
    anchor: "self",
    count,
    staggerSeconds,
  };
}
