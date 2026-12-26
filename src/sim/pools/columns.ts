export type Column =
  | Float64Array
  | Float32Array
  | Uint32Array
  | Uint16Array
  | Uint8Array
  | Int16Array;

export function moveRow(
  columns: readonly Column[],
  from: number,
  to: number,
): void {
  for (let index = 0; index < columns.length; index += 1) {
    const column = columns[index]!;
    column[to] = column[from]!;
  }
}

export function clearRow(columns: readonly Column[], row: number): void {
  for (let index = 0; index < columns.length; index += 1) {
    columns[index]![row] = 0;
  }
}
