import {
  GEM_REMOVE_COST,
  RARITY_SPECS,
  type CommandRejection,
  type GearInstance,
  type GearInstanceId,
  type GearRarity,
  type GemId,
  type RunState,
  type ZoneId,
} from "../contracts/index.ts";
import {
  FORGE_PHASES,
  perform,
  phaseRefusal,
  refuse,
  spendGold,
  type ActionCheck,
  type ActionResult,
} from "./actions.ts";
import { isSocketEmpty, quoteGemRemoval, socketCount } from "./economy.ts";
import {
  findGear,
  replaceGear,
  ringPreview,
  slotResonanceInfo,
  type RingPreview,
  type SlotResonanceInfo,
} from "./gearInventory.ts";

export const MAX_GEAR_SOCKETS = 2;

function withSocket(
  gear: GearInstance,
  socketIndex: number,
  gemId: GemId | null,
): GearInstance {
  const sockets = gear.sockets.map((current, index) =>
    index === socketIndex ? gemId : current,
  );
  return { ...gear, sockets };
}

export function canSocketGem(
  state: RunState,
  instanceId: GearInstanceId,
  socketIndex: number,
  gemId: GemId,
): ActionCheck<{ gear: GearInstance }> {
  const blocked = phaseRefusal(state, FORGE_PHASES);
  if (blocked) return blocked;
  const gear = findGear(state, instanceId);
  if (
    gear === undefined ||
    !isSocketEmpty(gear, socketIndex) ||
    !state.gems.includes(gemId)
  ) {
    return refuse("invalidTarget");
  }
  return { ok: true, cost: 0, gear };
}

export function socketGem(
  state: RunState,
  instanceId: GearInstanceId,
  socketIndex: number,
  gemId: GemId,
): ActionResult {
  const check = canSocketGem(state, instanceId, socketIndex, gemId);
  return perform(state, "socketGem", check, ({ gear }) => {
    const used = state.gems.indexOf(gemId);
    const socketed = replaceGear(state, withSocket(gear, socketIndex, gemId));
    return {
      state: {
        ...socketed,
        gems: state.gems.filter((_, index) => index !== used),
      },
      events: [
        { type: "gemSocketChanged", instanceId, socketIndex, gemId },
      ],
    };
  });
}

export function canRemoveGem(
  state: RunState,
  instanceId: GearInstanceId,
  socketIndex: number,
): ActionCheck<{ gear: GearInstance; gemId: GemId }> {
  const blocked = phaseRefusal(state, FORGE_PHASES);
  if (blocked) return blocked;
  const gear = findGear(state, instanceId);
  if (gear === undefined) return refuse("invalidTarget");
  const gemId = gear.sockets[socketIndex];
  const quote = quoteGemRemoval(gear, socketIndex, state.gold);
  if (!quote.ok || !gemId) {
    const reason = quote.ok ? "invalidTarget" : quote.reason;
    return refuse(reason, GEM_REMOVE_COST);
  }
  return { ...quote, gear, gemId };
}

export function removeGem(
  state: RunState,
  instanceId: GearInstanceId,
  socketIndex: number,
): ActionResult {
  const check = canRemoveGem(state, instanceId, socketIndex);
  return perform(state, "removeGem", check, ({ cost, gear, gemId }) => {
    const paid = spendGold(state, cost, "removeGem", "gem");
    const emptied = replaceGear(
      paid.state,
      withSocket(gear, socketIndex, null),
    );
    return {
      state: { ...emptied, gems: [...state.gems, gemId] },
      events: [
        ...paid.events,
        { type: "gemSocketChanged", instanceId, socketIndex, gemId: null },
      ],
    };
  });
}

export interface SocketPreview extends RingPreview {
  readonly gear: GearInstance | null;
  readonly resonance: SlotResonanceInfo | null;
  readonly cost: number;
  readonly canAfford: boolean;
  readonly reason: CommandRejection | null;
}

function socketPreview(
  state: RunState,
  gear: GearInstance | undefined,
  check: ActionCheck,
  cost: number,
  change: (current: GearInstance) => GearInstance,
): SocketPreview {
  const reason = check.ok ? null : check.reason;
  const validTarget = reason === null || reason === "notEnoughGold";
  const previewed = gear && validTarget ? change(gear) : gear;
  return {
    ...ringPreview(state, previewed),
    gear: previewed ?? null,
    resonance: previewed ? slotResonanceInfo(state, previewed.slot) : null,
    cost,
    canAfford: state.gold >= cost,
    reason,
  };
}

export function previewSocketGem(
  state: RunState,
  instanceId: GearInstanceId,
  socketIndex: number,
  gemId: GemId,
): SocketPreview {
  return socketPreview(
    state,
    findGear(state, instanceId),
    canSocketGem(state, instanceId, socketIndex, gemId),
    0,
    (gear) => withSocket(gear, socketIndex, gemId),
  );
}

export function previewRemoveGem(
  state: RunState,
  instanceId: GearInstanceId,
  socketIndex: number,
): SocketPreview {
  return socketPreview(
    state,
    findGear(state, instanceId),
    canRemoveGem(state, instanceId, socketIndex),
    GEM_REMOVE_COST,
    (gear) => withSocket(gear, socketIndex, null),
  );
}

export type SocketLockReason = "rarityLimit" | "fixedAtDrop";

export interface SocketLockInfo {
  readonly openSockets: number;
  readonly maxSockets: number;
  readonly lockedSockets: number;
  readonly zoneDropSockets: number;
  readonly reason: SocketLockReason | null;
}

function socketLockReason(
  rarity: GearRarity,
  lockedSockets: number,
): SocketLockReason | null {
  if (lockedSockets === 0) return null;
  return RARITY_SPECS[rarity].maxSockets < MAX_GEAR_SOCKETS
    ? "rarityLimit"
    : "fixedAtDrop";
}

export function socketLockInfo(
  gear: GearInstance,
  zone: ZoneId,
): SocketLockInfo {
  const openSockets = gear.sockets.length;
  const lockedSockets = Math.max(0, MAX_GEAR_SOCKETS - openSockets);
  return {
    openSockets,
    maxSockets: MAX_GEAR_SOCKETS,
    lockedSockets,
    zoneDropSockets: socketCount(gear.rarity, zone),
    reason: socketLockReason(gear.rarity, lockedSockets),
  };
}
