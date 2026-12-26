import {
  childPath,
  collectIssues,
  type IssueCode,
  type Report,
  type Validator,
} from "./issues.ts";

export type Rule<T> = (
  value: unknown,
  path: string,
  report: Report,
) => value is T;

export type Fields<T> = { readonly [K in keyof T]-?: Rule<T[K]> };

export type Inspection<T> = (value: T, path: string, report: Report) => void;

type Kinded = { readonly kind: string };
type KindFields<T extends Kinded> = {
  readonly [K in T["kind"]]: Fields<Omit<Extract<T, { kind: K }>, "kind">>;
};

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function describe(value: unknown): string {
  return typeof value === "object" && value !== null
    ? "an object"
    : String(value);
}

function accept<T>(
  accepts: (value: unknown) => boolean,
  code: IssueCode,
  expected: string,
): Rule<T> {
  return (value, path, report): value is T => {
    if (accepts(value)) return true;
    report(path, code, `expected ${expected}, received ${describe(value)}`);
    return false;
  };
}

export const text = accept<string>(
  (value) => typeof value === "string" && value.trim() !== "",
  "invalidType",
  "a non-empty string",
);

export function oneOf<const T>(
  values: readonly T[],
  code: IssueCode = "unknownId",
): Rule<T> {
  return accept<T>(
    (value) => (values as readonly unknown[]).includes(value),
    code,
    `one of ${values.join(", ")}`,
  );
}

export function prefixedId<P extends string>(prefix: P): Rule<`${P}${string}`> {
  const pattern = new RegExp(`^${prefix}[a-z][A-Za-z0-9]*$`);
  return accept<`${P}${string}`>(
    (value) => typeof value === "string" && pattern.test(value),
    "unknownId",
    `an ID such as ${prefix}camelCase`,
  );
}

function numeric(
  accepts: (value: number) => boolean,
  expected: string,
): Rule<number> {
  return (value, path, report): value is number => {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      report(
        path,
        "invalidType",
        `expected a finite number, received ${describe(value)}`,
      );
      return false;
    }
    if (accepts(value)) return true;
    report(path, "outOfRange", `expected ${expected}, received ${value}`);
    return false;
  };
}

export function between(min: number, max: number): Rule<number> {
  return numeric((value) => value >= min && value <= max, `${min}..${max}`);
}

export function positiveUpTo(max: number): Rule<number> {
  return numeric((value) => value > 0 && value <= max, `> 0 and <= ${max}`);
}

export function integerBetween(min: number, max: number): Rule<number> {
  return numeric(
    (value) => Number.isInteger(value) && value >= min && value <= max,
    `an integer in ${min}..${max}`,
  );
}

export const positive = numeric((value) => value > 0, "a positive number");
export const nonNegative = numeric((value) => value >= 0, "a number >= 0");
export const nonZero = numeric((value) => value !== 0, "a non-zero number");
export const fraction = positiveUpTo(1);

export function nullable<T>(rule: Rule<T>): Rule<T | null> {
  return (value, path, report): value is T | null =>
    value === null || rule(value, path, report);
}

export function optional<T>(rule: Rule<T>): Rule<T | undefined> {
  return (value, path, report): value is T | undefined =>
    value === undefined || rule(value, path, report);
}

function checkFields(
  value: Readonly<Record<string, unknown>>,
  fields: readonly (readonly [string, Rule<unknown>])[],
  path: string,
  report: Report,
): boolean {
  let valid = true;
  for (const [key, rule] of fields) {
    if (!rule(value[key], childPath(path, key), report)) valid = false;
  }
  return valid;
}

export function object<T>(fields: Fields<T>): Rule<T> {
  const entries = Object.entries(fields) as [string, Rule<unknown>][];
  return (value, path, report): value is T => {
    if (isRecord(value)) return checkFields(value, entries, path, report);
    report(path, "invalidType", "expected an object");
    return false;
  };
}

export function both<A, B>(first: Rule<A>, second: Rule<B>): Rule<A & B> {
  return (value, path, report): value is A & B => {
    const firstValid = first(value, path, report);
    return second(value, path, report) && firstValid;
  };
}

export function byKind<T extends Kinded>(kinds: KindFields<T>): Rule<T> {
  const names = Object.keys(kinds) as T["kind"][];
  const kindRule = oneOf(names);
  const rules = new Map<unknown, Rule<unknown>>(
    names.map((kind) => [kind, object(kinds[kind])]),
  );
  return (value, path, report): value is T => {
    if (!isRecord(value)) {
      report(path, "invalidType", "expected an object");
      return false;
    }
    const rule = rules.get(value.kind);
    if (rule !== undefined) return rule(value, path, report);
    return kindRule(value.kind, childPath(path, "kind"), report);
  };
}

export function arrayOf<T>(rule: Rule<T>): Rule<readonly T[]> {
  return (value, path, report): value is readonly T[] => {
    if (!Array.isArray(value)) {
      report(path, "invalidType", "expected an array");
      return false;
    }
    let valid = true;
    value.forEach((item: unknown, index) => {
      if (!rule(item, childPath(path, index), report)) valid = false;
    });
    return valid;
  };
}

export function refine<T>(
  rule: Rule<T>,
  ...inspections: readonly Inspection<T>[]
): Rule<T> {
  return (value, path, report): value is T => {
    if (!rule(value, path, report)) return false;
    let valid = true;
    const reportInvalid: Report = (...issue) => {
      valid = false;
      report(...issue);
    };
    for (const inspect of inspections) inspect(value, path, reportInvalid);
    return valid;
  };
}

export function nonEmpty<T>(rule: Rule<T>): Rule<readonly T[]> {
  return refine(arrayOf(rule), (items, path, report) => {
    if (items.length === 0) report(path, "emptyPool", "must not be empty");
  });
}

export function inspectTick(
  tickSeconds: number,
  durationSeconds: number,
  path: string,
  report: Report,
): void {
  if (tickSeconds <= durationSeconds) return;
  report(path, "invalidPhaseTiming", "a tick cannot outlast its duration");
}

export function reportDuplicates<T>(
  items: readonly T[],
  keyOf: (item: T) => unknown,
  pathOf: (index: number) => string,
  report: Report,
  code: IssueCode = "duplicateId",
): void {
  const seen = new Set<unknown>();
  items.forEach((item, index) => {
    const key = keyOf(item);
    if (seen.has(key)) report(pathOf(index), code, `duplicate ${String(key)}`);
    seen.add(key);
  });
}

function withoutDuplicates<T>(rule: Rule<readonly T[]>): Rule<readonly T[]> {
  return refine(rule, (items, path, report) =>
    reportDuplicates(
      items,
      (item) => item,
      (index) => childPath(path, index),
      report,
      "duplicateValue",
    ),
  );
}

export function uniqueList<T>(rule: Rule<T>): Rule<readonly T[]> {
  return withoutDuplicates(arrayOf(rule));
}

export function uniquePool<T>(rule: Rule<T>): Rule<readonly T[]> {
  return withoutDuplicates(nonEmpty(rule));
}

export function toValidator<T>(rule: Rule<T>): Validator {
  return (value, path = "") =>
    collectIssues((report) => {
      rule(value, path, report);
    });
}

export function toListValidator<T, K extends keyof T & string>(
  rule: Rule<T>,
  idKey: K,
): Validator {
  const listRule = nonEmpty(rule);
  return (value, path = "") =>
    collectIssues((report) => {
      listRule(value, path, report);
      if (!Array.isArray(value)) return;
      const identified = value.flatMap((item: unknown, index) =>
        isRecord(item) && item[idKey] !== undefined
          ? [
              {
                id: item[idKey],
                path: childPath(childPath(path, index), idKey),
              },
            ]
          : [],
      );
      reportDuplicates(
        identified,
        (item) => item.id,
        (position) => identified[position]!.path,
        report,
      );
    });
}
