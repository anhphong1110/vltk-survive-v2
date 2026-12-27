import type {
  CommandRejection,
  GoldReason,
  GoldSink,
  GoldSpentBySink,
  RunCommandType,
  RunEvent,
  RunPhase,
  RunState,
} from "../contracts/index.ts";

export type Passed<Details extends object = object> = {
  readonly ok: true;
  readonly cost: number;
} & Readonly<Details>;

export interface Refused {
  readonly ok: false;
  readonly reason: CommandRejection;
  readonly cost?: number;
}

export type ActionCheck<Details extends object = object> =
  | Passed<Details>
  | Refused;

export interface Applied {
  readonly state: RunState;
  readonly events: readonly RunEvent[];
}

export type ActionResult =
  | (Applied & { readonly ok: true })
  | (Applied & { readonly ok: false; readonly reason: CommandRejection });

export function refuse(reason: CommandRejection, cost?: number): Refused {
  return cost === undefined ? { ok: false, reason } : { ok: false, reason, cost };
}

export const SHOP_PHASES: readonly RunPhase[] = ["shop"];
export const FORGE_PHASES: readonly RunPhase[] = ["forge"];
export const LAUNCH_PHASES: readonly RunPhase[] = ["shop", "forge"];
export const INTERMISSION_PHASES: readonly RunPhase[] = [
  ...SHOP_PHASES,
  ...FORGE_PHASES,
];

export function phaseRefusal(
  state: Pick<RunState, "phase">,
  allowed: readonly RunPhase[],
): Refused | null {
  return allowed.includes(state.phase) ? null : refuse("wrongPhase");
}

export function charge(cost: number, gold: number): ActionCheck {
  return gold >= cost ? { ok: true, cost } : refuse("notEnoughGold", cost);
}

export function perform<Details extends object>(
  state: RunState,
  command: RunCommandType,
  check: ActionCheck<Details>,
  apply: (passed: Passed<Details>) => Applied,
): ActionResult {
  if (check.ok) return { ok: true, ...apply(check) };
  const { reason } = check;
  return {
    ok: false,
    reason,
    state,
    events: [{ type: "commandRejected", command, reason }],
  };
}

export function noGoldSpent(): GoldSpentBySink {
  return { gear: 0, enhance: 0, gem: 0, potion: 0, reforge: 0, event: 0 };
}

function chargedSinks(
  state: RunState,
  cost: number,
  sink: GoldSink,
): Pick<RunState, "goldSpentBySink"> {
  if (cost <= 0) return {};
  const spent = { ...noGoldSpent(), ...state.goldSpentBySink };
  return { goldSpentBySink: { ...spent, [sink]: spent[sink] + cost } };
}

export function spendGold(
  state: RunState,
  cost: number,
  reason: GoldReason,
  sink: GoldSink,
): Applied {
  return {
    state: {
      ...state,
      ...chargedSinks(state, cost, sink),
      gold: state.gold - cost,
      goldSpent: state.goldSpent + cost,
    },
    events: [{ type: "goldChanged", delta: -cost, reason }],
  };
}
