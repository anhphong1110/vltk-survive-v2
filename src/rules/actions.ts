import type {
  CommandRejection,
  GoldReason,
  RunCommandType,
  RunEvent,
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

export function spendGold(
  state: RunState,
  cost: number,
  reason: GoldReason,
): Applied {
  return {
    state: {
      ...state,
      gold: state.gold - cost,
      goldSpent: state.goldSpent + cost,
    },
    events: [{ type: "goldChanged", delta: -cost, reason }],
  };
}
