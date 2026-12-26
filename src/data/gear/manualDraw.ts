import {
  MANUAL_OFFER_COUNT,
  type ManualId,
  type Rng,
  type SkillTag,
} from "../../contracts/index.ts";
import type { SkillSpec, TomeSpec } from "../schema.ts";
import { MANUAL_SPECS } from "./manuals.ts";

export function skillTagsOf(
  specs: readonly SkillSpec[],
): ReadonlySet<SkillTag> {
  const tags = new Set<SkillTag>();
  for (const spec of specs) {
    for (const tag of spec.tags) tags.add(tag);
    if (spec.kind !== "active") continue;
    for (const variant of spec.variants) {
      for (const tag of variant.tags) tags.add(tag);
    }
  }
  return tags;
}

function matches(manual: TomeSpec, tags: ReadonlySet<SkillTag>): boolean {
  return manual.requiredTags.some((tag) => tags.has(tag));
}

export function isManualEligible(
  manual: TomeSpec,
  learnedTags: ReadonlySet<SkillTag>,
): boolean {
  return manual.requiredTags.length === 0 || matches(manual, learnedTags);
}

function takeWeighted(pool: TomeSpec[], rng: Rng): TomeSpec {
  const total = pool.reduce((sum, manual) => sum + manual.offerWeight, 0);
  let roll = rng.nextFloat() * total;
  let index = 0;
  while (index < pool.length - 1 && roll >= pool[index]!.offerWeight) {
    roll -= pool[index]!.offerWeight;
    index += 1;
  }
  return pool.splice(index, 1)[0]!;
}

export interface ManualOfferRequest {
  readonly owned: readonly ManualId[];
  readonly learnedTags: ReadonlySet<SkillTag>;
  readonly sectTags: ReadonlySet<SkillTag>;
}

export function drawManualOffers(
  request: ManualOfferRequest,
  rng: Rng,
): ManualId[] {
  const unowned = MANUAL_SPECS.filter(
    (manual) => !request.owned.includes(manual.id),
  );
  const eligible = unowned.filter((manual) =>
    isManualEligible(manual, request.learnedTags),
  );
  const backup = unowned.filter(
    (manual) =>
      !eligible.includes(manual) && matches(manual, request.sectTags),
  );
  const offers: ManualId[] = [];
  for (const pool of [eligible, backup]) {
    while (offers.length < MANUAL_OFFER_COUNT && pool.length > 0) {
      offers.push(takeWeighted(pool, rng).id);
    }
  }
  return offers;
}
