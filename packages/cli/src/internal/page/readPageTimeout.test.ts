import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { readPageTimeout } from "./readPageTimeout";

describe("readPageTimeout", () => {
  test("uses a two-minute default and keeps a caller's number as given", () => {
    assert.equal(readPageTimeout(undefined, "Capture"), 2 * 60 * 1000);
    assert.equal(readPageTimeout(42_500, "Render"), 42_500);
  });

  test("decodes command text from 1 to the timer limit of 2^31 - 1", () => {
    assert.equal(readPageTimeout("1", "Capture"), 1);
    assert.equal(readPageTimeout("600000", "Render"), 600_000);
    assert.equal(readPageTimeout(String(2 ** 31 - 1), "Capture"), 2 ** 31 - 1);
  });

  test("refuses command text that is not a whole number in range, naming the command", () => {
    for (const host of ["Capture", "Render"] as const)
      for (const text of ["", "0", "-1", "abc", "1.5", "6e5", "0x10", " 5", "007", String(2 ** 31)])
        assert.throws(() => readPageTimeout(text, host), {
          message: `${host} --timeout-ms "${text}" is not a whole number of milliseconds from 1 to ${2 ** 31 - 1}`,
        });
  });
});
