import assert from "node:assert/strict";
import { test } from "vitest";
import { admitHumanRepeatCount } from "./admitHumanRepeatCount";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("admitHumanRepeatCount admits a positive whole count", () => {
  for (const count of [1, 2, 40]) assert.equal(requireMotionValue(admitHumanRepeatCount(count)), count);
});

test("admitHumanRepeatCount refuses zero, a negative or a fractional count on its axis", () => {
  for (const count of [0, -1, 1.5]) {
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(admitHumanRepeatCount(count));
    assert.equal(error.axis, "count");
    assert.equal(error.value, count);
  }
});
