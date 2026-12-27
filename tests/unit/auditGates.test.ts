import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";

const SRC = join(import.meta.dirname, "../../src");
const THEME = "ui/styles/theme.css";
const MAX_FILE_LINES = 500;
const HARDCODED_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i;

function sourceFiles(): string[] {
  return readdirSync(SRC, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(SRC, join(entry.parentPath, entry.name)));
}

function linesOf(file: string): string[] {
  return readFileSync(join(SRC, file), "utf8").trimEnd().split("\n");
}

describe("source audit", () => {
  test("every file in src stays within the line limit", () => {
    const oversized = sourceFiles()
      .map((file) => ({ file, lines: linesOf(file).length }))
      .filter(({ lines }) => lines > MAX_FILE_LINES);
    expect(oversized).toEqual([]);
  });

  test("ui colors come only from theme tokens", () => {
    const uiFiles = sourceFiles().filter(
      (file) => file.startsWith("ui/") && file !== THEME,
    );
    expect(uiFiles).toContain("ui/hud/hud.css");
    const hardcoded = uiFiles.flatMap((file) =>
      linesOf(file).flatMap((line, index) =>
        HARDCODED_COLOR.test(line) ? [`${file}:${index + 1}`] : [],
      ),
    );
    expect(hardcoded).toEqual([]);
  });
});
