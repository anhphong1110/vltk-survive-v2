export const ISSUE_CODES = [
  "invalidType",
  "unknownId",
  "unknownElement",
  "unknownTag",
  "unknownRarity",
  "unknownReference",
  "outOfRange",
  "invalidCount",
  "emptyPool",
  "duplicateId",
  "duplicateValue",
  "invalidPhaseTiming",
  "telegraphTooShort",
  "missingVariant",
  "missingContent",
  "contractMismatch",
] as const;
export type IssueCode = (typeof ISSUE_CODES)[number];

export interface ValidationIssue {
  readonly path: string;
  readonly code: IssueCode;
  readonly message: string;
}

export type Report = (path: string, code: IssueCode, message: string) => void;

export type Validator = (value: unknown, path?: string) => ValidationIssue[];

export function collectIssues(
  inspect: (report: Report) => void,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  inspect((path, code, message) => issues.push({ path, code, message }));
  return issues;
}

export function childPath(path: string, key: string | number): string {
  if (typeof key === "number") return `${path}[${key}]`;
  return path === "" ? key : `${path}.${key}`;
}
