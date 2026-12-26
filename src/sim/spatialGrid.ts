import {
  ARENA_BOUNDS,
  type ArenaBounds,
} from "../contracts/constants.ts";

export const DEFAULT_CELL_SIZE_SU = 100;

export class SpatialGrid {
  readonly results: Uint16Array;
  private readonly columns: number;
  private readonly rows: number;
  private readonly heads: Int32Array;
  private readonly links: Int32Array;
  private readonly xs: Float32Array;
  private readonly zs: Float32Array;
  private readonly radii: Float32Array;
  private size = 0;
  private largestRadius = 0;
  private readonly items: Uint16Array;

  constructor(
    readonly capacity: number,
    private readonly bounds: ArenaBounds = ARENA_BOUNDS,
    private readonly cellSize: number = DEFAULT_CELL_SIZE_SU,
  ) {
    this.columns = Math.ceil((bounds.maxX - bounds.minX) / cellSize);
    this.rows = Math.ceil((bounds.maxZ - bounds.minZ) / cellSize);
    this.heads = new Int32Array(this.columns * this.rows).fill(-1);
    this.links = new Int32Array(capacity);
    this.xs = new Float32Array(capacity);
    this.zs = new Float32Array(capacity);
    this.radii = new Float32Array(capacity);
    this.items = new Uint16Array(capacity);
    this.results = new Uint16Array(capacity);
  }

  clear(): void {
    this.heads.fill(-1);
    this.size = 0;
    this.largestRadius = 0;
  }

  insert(item: number, x: number, z: number, radius = 0): void {
    if (this.size >= this.capacity) {
      throw new RangeError(`SpatialGrid is full: ${this.capacity}`);
    }
    const node = this.size;
    this.size += 1;
    const cell =
      this.row(z) * this.columns + this.column(x);
    this.items[node] = item;
    this.xs[node] = x;
    this.zs[node] = z;
    this.radii[node] = radius;
    this.links[node] = this.heads[cell]!;
    this.heads[cell] = node;
    if (radius > this.largestRadius) this.largestRadius = radius;
  }

  queryCircle(
    x: number,
    z: number,
    radius: number,
    out: Uint16Array = this.results,
  ): number {
    const reach = radius + this.largestRadius;
    const lastColumn = this.column(x + reach);
    const lastRow = this.row(z + reach);
    let found = 0;
    for (let row = this.row(z - reach); row <= lastRow; row += 1) {
      for (
        let column = this.column(x - reach);
        column <= lastColumn;
        column += 1
      ) {
        let node = this.heads[row * this.columns + column]!;
        while (node >= 0) {
          const dx = this.xs[node]! - x;
          const dz = this.zs[node]! - z;
          const limit = radius + this.radii[node]!;
          if (dx * dx + dz * dz <= limit * limit && found < out.length) {
            out[found] = this.items[node]!;
            found += 1;
          }
          node = this.links[node]!;
        }
      }
    }
    return found;
  }

  private column(x: number): number {
    const index = Math.floor((x - this.bounds.minX) / this.cellSize);
    return Math.min(this.columns - 1, Math.max(0, index));
  }

  private row(z: number): number {
    const index = Math.floor((z - this.bounds.minZ) / this.cellSize);
    return Math.min(this.rows - 1, Math.max(0, index));
  }
}
