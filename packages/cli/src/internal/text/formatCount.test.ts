import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { formatCount } from "./formatCount";

describe("formatCount", () => {
  test.each([
    [0, "file", "0 files"],
    [1, "file", "1 file"],
    [2, "file", "2 files"],
    [1, "existing project file", "1 existing project file"],
    [3, "page error", "3 page errors"],
  ])("prints %i %s as %s", (count: number, noun: string, expected: string) => {
    assert.equal(formatCount(count, noun), expected);
  });
});
