import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { formatCount } from "./formatCount";

describe("formatCount", () => {
  test.each([
    [0, "byte", "0 bytes"],
    [1, "byte", "1 byte"],
    [2, "byte", "2 bytes"],
    [1, "horizontal metric", "1 horizontal metric"],
    [3, '"kern" table byte', '3 "kern" table bytes'],
  ])("prints %i %s as %s", (count: number, noun: string, expected: string) => {
    assert.equal(formatCount(count, noun), expected);
  });
});
