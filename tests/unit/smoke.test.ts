import { expect, test } from "vitest";

test("the unit suite runs without a DOM", () => {
  expect(typeof document).toBe("undefined");
});
