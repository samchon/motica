import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanRangeShareOf } from "./humanRangeShareOf";

describe("humanRangeShareOf", () => {
  test("scales a level's share linearly within [0.5, 1.5] of it", () => {
    const base: number = requireMotionValue(humanRangeShareOf({ type: "level", level: "light" }));
    for (const scale of [0.5, 0.8, 1, 1.5])
      assert.equal(requireMotionValue(humanRangeShareOf({ type: "scaled", level: "light", scale })), base * scale);
  });

  test("names the neighbouring level for a scale beyond [0.5, 1.5], and explicit degrees past the ends", () => {
    assert.match(readMotionFinding(humanRangeShareOf({ type: "scaled", level: "half", scale: 1.6 })).fix, /use the level deep/);
    assert.match(readMotionFinding(humanRangeShareOf({ type: "scaled", level: "half", scale: 0.4 })).fix, /use the level light/);
    assert.match(readMotionFinding(humanRangeShareOf({ type: "scaled", level: "slight", scale: 0.4 })).fix, /state explicit degrees/);
  });

  test("refuses a scaled share above the whole range", () => {
    assert.match(readMotionFinding(humanRangeShareOf({ type: "scaled", level: "full", scale: 1.2 })).reason, /exceeds the whole range/);
  });
});
