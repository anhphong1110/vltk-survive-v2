export type Guard<T> = (value: unknown) => value is T;

export type Shape<T> = { readonly [K in keyof T]-?: Guard<T[K]> };

export type UnknownRecord = Readonly<Record<string, unknown>>;

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

export function integerIn(min: number, max: number): Guard<number> {
  return (value): value is number =>
    Number.isInteger(value) &&
    (value as number) >= min &&
    (value as number) <= max;
}

export const isCount = integerIn(0, Number.MAX_SAFE_INTEGER);

export function oneOf<const T>(values: readonly T[]): Guard<T> {
  return (value): value is T => (values as readonly unknown[]).includes(value);
}

export function prefixed<P extends string>(prefix: P): Guard<`${P}${string}`> {
  return (value): value is `${P}${string}` =>
    typeof value === "string" && value.startsWith(prefix);
}

export function either<A, B>(a: Guard<A>, b: Guard<B>): Guard<A | B> {
  return (value): value is A | B => a(value) || b(value);
}

export function nullable<T>(guard: Guard<T>): Guard<T | null> {
  return (value): value is T | null => value === null || guard(value);
}

export function optional<T>(guard: Guard<T>): Guard<T | undefined> {
  return (value): value is T | undefined =>
    value === undefined || guard(value);
}

export function arrayOf<T>(guard: Guard<T>): Guard<readonly T[]> {
  return (value): value is readonly T[] =>
    Array.isArray(value) && value.every(guard);
}

export function recordOf<K extends string, T>(
  keys: readonly K[],
  guard: Guard<T>,
): Guard<Readonly<Record<K, T>>> {
  return (value): value is Readonly<Record<K, T>> =>
    isRecord(value) && keys.every((key) => guard(value[key]));
}

export function dictionaryOf<T>(
  isKey: Guard<string>,
  guard: Guard<T>,
): Guard<Readonly<Record<string, T>>> {
  return (value): value is Readonly<Record<string, T>> =>
    isRecord(value) &&
    Object.entries(value).every(([key, entry]) => isKey(key) && guard(entry));
}

export function shape<T>(fields: Shape<T>): Guard<T> {
  const entries = Object.entries(fields as Record<string, Guard<unknown>>);
  return (value): value is T =>
    isRecord(value) && entries.every(([key, guard]) => guard(value[key]));
}
