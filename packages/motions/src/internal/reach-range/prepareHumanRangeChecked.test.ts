import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareHumanRangeChecked } from "./prepareHumanRangeChecked";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareHumanRangeChecked", () => {
  const check = prepareHumanRangeChecked(90, "shoulder.flexion");

  test("accepts sourced degrees at zero, interior, and upper endpoint", () => {
    for (const degrees of [0, 45, 90])
      assert.equal(requireMotionValue(check({ type: "explicit", degrees, source: "AAOS 1965" })), degrees);
  });

  test("rejects blank or whitespace-only sources", () => {
    for (const source of ["", "   "])
      assert.match(readMotionFinding(check({ type: "explicit", degrees: 30, source })).reason, /Explicit degrees state their source/);
  });

  test("refuses negative degrees or degrees exceeding the bound", () => {
    for (const degrees of [-0.5, 90.5])
      assert.equal(readMotionFinding(check({ type: "explicit", degrees, source: "AAOS 1965" })).path, "shoulder.flexion");
  });
});
