import type { GearInstance, GemId } from "../../contracts/gear.ts";
import type { RunState } from "../../contracts/run.ts";
import { zoneOfWave } from "../../contracts/waves.ts";
import {
  MAX_GEAR_SOCKETS,
  previewRemoveGem,
  previewSocketGem,
  socketLockInfo,
  type SocketPreview,
} from "../../rules/forgeSockets.ts";
import { rarityVm } from "../shared/gearLabels.ts";
import { priceVm, type PriceVm } from "../shared/priceVm.ts";
import { gemLabel } from "../shop/shelfVm.ts";
import { ringPreviewVm, type RingPreviewVm } from "./ringPreviewVm.ts";

export interface GemOptionVm {
  readonly gemId: GemId;
  readonly name: string;
  readonly effect: string;
  readonly count: number;
}

export interface SocketVm {
  readonly index: number;
  readonly gem: { readonly name: string; readonly effect: string } | null;
  readonly locked: string | null;
  readonly remove: PriceVm | null;
}

export interface GemBenchVm {
  readonly sockets: readonly SocketVm[];
  readonly options: readonly GemOptionVm[];
}

export type SocketRequest =
  | { readonly kind: "socket"; readonly socketIndex: number; readonly gemId: GemId }
  | { readonly kind: "remove"; readonly socketIndex: number };

function removePrice(
  state: RunState,
  preview: SocketPreview,
): PriceVm {
  const check =
    preview.reason === null
      ? { ok: true as const, cost: preview.cost }
      : { ok: false as const, reason: preview.reason, cost: preview.cost };
  return priceVm(check, state.gold, { invalidTarget: "Lỗ đang trống" });
}

function lockedText(state: RunState, gear: GearInstance): string {
  const { reason } = socketLockInfo(gear, zoneOfWave(state.wave));
  if (reason !== "rarityLimit") return "Số lỗ cố định khi rơi";
  return `Bậc ${rarityVm(gear.rarity).label} không mở thêm lỗ`;
}

function socketVm(
  state: RunState,
  gear: GearInstance,
  index: number,
): SocketVm {
  if (index >= gear.sockets.length) {
    return { index, gem: null, locked: lockedText(state, gear), remove: null };
  }
  const gemId = gear.sockets[index] ?? null;
  if (gemId === null) return { index, gem: null, locked: null, remove: null };
  const preview = previewRemoveGem(state, gear.instanceId, index);
  const remove = removePrice(state, preview);
  return { index, gem: gemLabel(gemId), locked: null, remove };
}

function gemOptions(state: RunState): GemOptionVm[] {
  const counts = new Map<GemId, number>();
  for (const gemId of state.gems) {
    counts.set(gemId, (counts.get(gemId) ?? 0) + 1);
  }
  return [...counts].sort().map(([gemId, count]) => {
    const { name, effect } = gemLabel(gemId);
    return { gemId, name, effect, count };
  });
}

export function gemBench(state: RunState, gear: GearInstance): GemBenchVm {
  return {
    sockets: Array.from({ length: MAX_GEAR_SOCKETS }, (_, index) =>
      socketVm(state, gear, index),
    ),
    options: gemOptions(state),
  };
}

export function socketPreviewVm(
  state: RunState,
  instanceId: number,
  request: SocketRequest,
): RingPreviewVm | null {
  const { socketIndex } = request;
  const preview =
    request.kind === "socket"
      ? previewSocketGem(state, instanceId, socketIndex, request.gemId)
      : previewRemoveGem(state, instanceId, socketIndex);
  const { gear, reason } = preview;
  if (gear === null || reason === "invalidTarget") return null;
  const removing = request.kind === "remove";
  const label = removing ? "Xác nhận gỡ" : "Xác nhận khảm";
  return ringPreviewVm(state, {
    gear,
    title: removing
      ? "Xem trước sau khi gỡ ngọc"
      : `Xem trước sau khi khảm ${gemLabel(request.gemId).name}`,
    confirmLabel: label,
    confirm: removePrice(state, preview),
  });
}
