import {
  affixBit,
  ENTITY_FLAGS,
  MAX_ACTIVE_ENEMIES,
} from "../../contracts/index.ts";
import type { EnemyBuffer } from "../../contracts/index.ts";
import { LIEN_KET_MAX_RANGE_SU } from "../vfx/skillVfxCatalog.ts";

const RANGE_SQ = LIEN_KET_MAX_RANGE_SU * LIEN_KET_MAX_RANGE_SU;
const LINK_BIT = affixBit("lienKet");

// The snapshot lacks partner uids, so this mirrors the sim's pairing rule.
export class LienKetPairs {
  count = 0;
  readonly ownerSlot = new Uint8Array(MAX_ACTIVE_ENEMIES);
  readonly partnerSlot = new Uint8Array(MAX_ACTIVE_ENEMIES);
  private readonly ownerUid = new Uint32Array(MAX_ACTIVE_ENEMIES);
  private readonly partnerUid = new Uint32Array(MAX_ACTIVE_ENEMIES);
  private readonly linked = new Uint8Array(MAX_ACTIVE_ENEMIES);

  update(enemies: EnemyBuffer): void {
    this.linked.fill(0);
    this.keepExisting(enemies);
    for (let slot = 0; slot < enemies.count; slot += 1) {
      if ((enemies.affixMask[slot]! & LINK_BIT) === 0) continue;
      if (this.linked[slot] !== 0) continue;
      const partner = this.nearestFreeElite(enemies, slot);
      if (partner >= 0) this.add(enemies, slot, partner);
    }
  }

  private keepExisting(enemies: EnemyBuffer): void {
    const previous = this.count;
    this.count = 0;
    for (let index = 0; index < previous; index += 1) {
      const owner = slotOfUid(enemies, this.ownerUid[index]!);
      const partner = slotOfUid(enemies, this.partnerUid[index]!);
      if (owner < 0 || partner < 0) continue;
      if (distanceSq(enemies, owner, partner) > RANGE_SQ) continue;
      this.add(enemies, owner, partner);
    }
  }

  private add(enemies: EnemyBuffer, owner: number, partner: number): void {
    const index = this.count;
    this.ownerSlot[index] = owner;
    this.partnerSlot[index] = partner;
    this.ownerUid[index] = enemies.uid[owner]!;
    this.partnerUid[index] = enemies.uid[partner]!;
    this.linked[owner] = 1;
    this.linked[partner] = 1;
    this.count += 1;
  }

  private nearestFreeElite(enemies: EnemyBuffer, slot: number): number {
    let best = -1;
    let bestDistanceSq = RANGE_SQ;
    for (let other = 0; other < enemies.count; other += 1) {
      if (other === slot || this.linked[other] !== 0) continue;
      if ((enemies.flags[other]! & ENTITY_FLAGS.elite) === 0) continue;
      const distance = distanceSq(enemies, slot, other);
      if (distance > bestDistanceSq) continue;
      best = other;
      bestDistanceSq = distance;
    }
    return best;
  }
}

function slotOfUid(enemies: EnemyBuffer, uid: number): number {
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (enemies.uid[slot] === uid) return slot;
  }
  return -1;
}

function distanceSq(enemies: EnemyBuffer, from: number, to: number): number {
  const dx = enemies.x[to]! - enemies.x[from]!;
  const dz = enemies.z[to]! - enemies.z[from]!;
  return dx * dx + dz * dz;
}
