import type { StorageAdapter } from "../contracts/index.ts";

export class MemoryStorageAdapter implements StorageAdapter {
  private readonly items = new Map<string, string>();
  private readonly capacityChars: number;

  constructor(capacityChars = Number.POSITIVE_INFINITY) {
    this.capacityChars = capacityChars;
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.usedCharsWith(key, value) > this.capacityChars) {
      const error = new Error(`Storage capacity exceeded writing ${key}`);
      error.name = "QuotaExceededError";
      throw error;
    }
    this.items.set(key, value);
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  private usedCharsWith(key: string, value: string): number {
    let used = key.length + value.length;
    for (const [otherKey, otherValue] of this.items) {
      if (otherKey !== key) used += otherKey.length + otherValue.length;
    }
    return used;
  }
}
