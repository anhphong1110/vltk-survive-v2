export const RNG_STREAMS = [
  "combat",
  "loot",
  "shop",
  "route",
  "event",
  "forge",
] as const;
export type RngStream = (typeof RNG_STREAMS)[number];

export type RngState = readonly [number, number, number, number];
export type RngStreamStates = Readonly<Record<RngStream, RngState>>;

export interface Rng {
  nextUint32(): number;
  nextFloat(): number;
  nextInt(minInclusive: number, maxExclusive: number): number;
  snapshot(): RngState;
  restore(state: RngState): void;
}

export type RngStreamSet = Readonly<Record<RngStream, Rng>>;

const UINT32_RANGE = 0x1_0000_0000;
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const SPLITMIX_INCREMENT = 0x9e3779b9;

function isUint32(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < UINT32_RANGE
  );
}

export function isRngState(value: unknown): value is RngState {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every(isUint32) &&
    value.some((word) => word !== 0)
  );
}

export function isRngStreamStates(value: unknown): value is RngStreamStates {
  if (typeof value !== "object" || value === null) return false;
  const states = value as Partial<Record<RngStream, unknown>>;
  return RNG_STREAMS.every((stream) => isRngState(states[stream]));
}

function rotateLeft(value: number, bits: number): number {
  return (value << bits) | (value >>> (32 - bits));
}

function hashText(text: string): number {
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), FNV_PRIME);
  }
  return hash >>> 0;
}

function splitmix32(counter: number): number {
  let mixed = counter;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x21f0aaad);
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x735a2d97);
  return (mixed ^ (mixed >>> 15)) >>> 0;
}

export function seedRngState(seed: number, stream: RngStream): RngState {
  if (!isUint32(seed)) {
    throw new RangeError(`Seed must be an unsigned 32-bit integer: ${seed}`);
  }
  const base = splitmix32(seed) ^ hashText(stream);
  return [
    splitmix32(base + SPLITMIX_INCREMENT),
    splitmix32(base + SPLITMIX_INCREMENT * 2),
    splitmix32(base + SPLITMIX_INCREMENT * 3),
    splitmix32(base + SPLITMIX_INCREMENT * 4),
  ];
}

function mapStreams<T>(
  create: (stream: RngStream) => T,
): Record<RngStream, T> {
  return {
    combat: create("combat"),
    loot: create("loot"),
    shop: create("shop"),
    route: create("route"),
    event: create("event"),
    forge: create("forge"),
  };
}

export function seedRngStreamStates(seed: number): RngStreamStates {
  return mapStreams((stream) => seedRngState(seed, stream));
}

class Xoshiro128StarStar implements Rng {
  private a = 0;
  private b = 0;
  private c = 0;
  private d = 0;

  constructor(state: RngState) {
    this.restore(state);
  }

  nextUint32(): number {
    const result = Math.imul(rotateLeft(Math.imul(this.b, 5), 7), 9) >>> 0;
    const shifted = this.b << 9;
    this.c ^= this.a;
    this.d ^= this.b;
    this.b ^= this.c;
    this.a ^= this.d;
    this.c ^= shifted;
    this.d = rotateLeft(this.d, 11);
    return result;
  }

  nextFloat(): number {
    return this.nextUint32() / UINT32_RANGE;
  }

  nextInt(minInclusive: number, maxExclusive: number): number {
    if (
      !Number.isInteger(minInclusive) ||
      !Number.isInteger(maxExclusive) ||
      maxExclusive <= minInclusive
    ) {
      throw new RangeError(
        `Invalid integer range [${minInclusive}, ${maxExclusive})`,
      );
    }
    const span = maxExclusive - minInclusive;
    return minInclusive + Math.floor(this.nextFloat() * span);
  }

  snapshot(): RngState {
    return [this.a >>> 0, this.b >>> 0, this.c >>> 0, this.d >>> 0];
  }

  restore(state: RngState): void {
    if (!isRngState(state)) throw new RangeError("Invalid RNG state");
    [this.a, this.b, this.c, this.d] = state;
  }
}

export function createRng(state: RngState): Rng {
  return new Xoshiro128StarStar(state);
}

export function createRngStreams(states: RngStreamStates): RngStreamSet {
  return mapStreams((stream) => createRng(states[stream]));
}

export function snapshotRngStreams(streams: RngStreamSet): RngStreamStates {
  return mapStreams((stream) => streams[stream].snapshot());
}
