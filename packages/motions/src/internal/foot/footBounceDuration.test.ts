import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { footBounceDuration } from "./footBounceDuration";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("footBounceDuration", (): void => {
  function refusedOn(count: number, rate: number): string {
    return readMotionFinding(footBounceDuration(count, rate)).axis;
  }

  test("lasts the beats over the rate", (): void => {
    assert.equal(requireMotionValue(footBounceDuration(4, 2)), 2);
    assert.equal(requireMotionValue(footBounceDuration(3, 4)), 0.75);
  });

  test("refuses a count that is not a positive whole number", (): void => {
    for (const count of [2.5, 0, -1]) assert.equal(refusedOn(count, 2), "count");
  });

  test("refuses a rate that yields no finite positive duration", (): void => {
    assert.equal(refusedOn(4, 0), "rate");
    assert.equal(refusedOn(4, -2), "rate");
    assert.equal(refusedOn(4, 1e-320), "rate");
  });
});
