import { MAX_ACTIVE_ENEMIES } from "../../contracts/index.ts";

function createTrack() {
  return {
    count: 0,
    uid: new Uint32Array(MAX_ACTIVE_ENEMIES),
    animation: new Uint8Array(MAX_ACTIVE_ENEMIES),
    startSeconds: new Float64Array(MAX_ACTIVE_ENEMIES),
  };
}

export class AnimationClock {
  private previous = createTrack();
  private current = createTrack();

  beginFrame(): void {
    const recycled = this.previous;
    this.previous = this.current;
    this.current = recycled;
    this.current.count = 0;
  }

  elapsed(
    slot: number,
    uid: number,
    animation: number,
    seconds: number,
  ): number {
    const before = this.previousSlot(slot, uid);
    let start = seconds;
    if (before >= 0 && this.previous.animation[before] === animation) {
      start = Math.min(this.previous.startSeconds[before]!, seconds);
    }
    this.current.uid[slot] = uid;
    this.current.animation[slot] = animation;
    this.current.startSeconds[slot] = start;
    this.current.count = Math.max(this.current.count, slot + 1);
    return seconds - start;
  }

  private previousSlot(slot: number, uid: number): number {
    const { count, uid: uids } = this.previous;
    if (slot < count && uids[slot] === uid) return slot;
    for (let index = 0; index < count; index += 1) {
      if (uids[index] === uid) return index;
    }
    return -1;
  }
}
