export const NO_CAST = 0;
export const REACTIVE_CAST = 1;

export const CAST_FLAGS = {
  doanHon: 1,
  canLongUsed: 2,
  alternated: 4,
  voAnh: 8,
} as const;

const LEDGER_SIZE = 256;

export class CastLedger {
  private readonly flags = new Uint8Array(LEDGER_SIZE);
  private nextId = REACTIVE_CAST + 1;

  open(): number {
    while (this.nextId % LEDGER_SIZE <= REACTIVE_CAST) this.nextId += 1;
    const id = this.nextId;
    this.nextId += 1;
    this.flags[id % LEDGER_SIZE] = 0;
    return id;
  }

  has(id: number, flag: number): boolean {
    if (id <= REACTIVE_CAST) return false;
    return (this.flags[id % LEDGER_SIZE]! & flag) !== 0;
  }

  add(id: number, flag: number): void {
    if (id <= REACTIVE_CAST) return;
    this.flags[id % LEDGER_SIZE] = this.flags[id % LEDGER_SIZE]! | flag;
  }

  remove(id: number, flag: number): void {
    if (id <= REACTIVE_CAST) return;
    this.flags[id % LEDGER_SIZE] = this.flags[id % LEDGER_SIZE]! & ~flag;
  }
}
