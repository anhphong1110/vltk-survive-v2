import { EVENT_SPECS } from "../../src/data/events.ts";
import { ROUTE_SPECS } from "../../src/data/routes.ts";
import type { RewardOutcome } from "../../src/data/schema/routes.ts";
import { eventCosts } from "../../src/rules/events.ts";
import { rewardGoldAmount } from "../../src/rules/rewards.ts";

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

function rewardGold(
  rewards: readonly RewardOutcome[],
  wave: number,
): number {
  return rewards.reduce(
    (total, reward) =>
      reward.kind === "gold"
        ? total + rewardGoldAmount(reward, wave)
        : total,
    0,
  );
}

function mostBonusFrom(index: number, seen: ReadonlySet<string>): number {
  const route = ROUTE_SPECS[index];
  if (route === undefined) return 0;
  const wave = route.afterWave;
  const options = route.branches.flatMap((branch) => {
    const fork = rewardGold(branch.rewards, wave);
    const skipped = fork + mostBonusFrom(index + 1, seen);
    if (!branch.nodeTypes.includes("event")) return [skipped];
    const taken = EVENT_SPECS.filter(
      (spec) => spec.firstWave <= wave && !seen.has(spec.id),
    ).flatMap((spec) => {
      const gain = Math.max(
        ...spec.choices.map((choice) => rewardGold(choice.gains, wave)),
      );
      if (gain === 0) return [];
      const next = new Set([...seen, spec.id]);
      return [fork + gain + mostBonusFrom(index + 1, next)];
    });
    return [skipped, ...taken];
  });
  return Math.max(...options);
}

export function worstCaseBonusGold(): number {
  return mostBonusFrom(0, new Set());
}
