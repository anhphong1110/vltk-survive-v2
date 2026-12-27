import { EVENT_SPECS } from "../../src/data/events.ts";
import { ROUTE_SPECS } from "../../src/data/routes.ts";
import { eventCosts } from "../../src/rules/events.ts";

const PAID_EVENTS = EVENT_SPECS.filter((spec) =>
  spec.choices.some((choice) =>
    choice.costs.some((cost) => cost.kind === "gold"),
  ),
);
const EVENT_FORKS = ROUTE_SPECS.filter((route) =>
  route.branches.some((branch) => branch.nodeTypes.includes("event")),
).map((route) => route.afterWave);

function mostGoldFrom(fork: number, seen: ReadonlySet<string>): number {
  const wave = EVENT_FORKS[fork];
  if (wave === undefined) return 0;
  let best = mostGoldFrom(fork + 1, seen);
  for (const spec of PAID_EVENTS) {
    if (spec.firstWave > wave || seen.has(spec.id)) continue;
    const context = { maxHp: 100, canLevelUp: true };
    const gold = Math.max(
      ...spec.choices.map((choice) => eventCosts(choice, wave, context).gold),
    );
    const rest = mostGoldFrom(fork + 1, new Set([...seen, spec.id]));
    best = Math.max(best, gold + rest);
  }
  return best;
}

export function worstCaseEventGold(): number {
  return mostGoldFrom(0, new Set());
}
