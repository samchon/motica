import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { admitWallTop } from "./admitWallTop";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("admitWallTop", () => {
  const measure = { hipHeight: 0.9, shoulderHeight: 1.45, upperArm: 0.3, forearm: 0.25 };
  const reach: number =
    0.5 * measure.hipHeight +
    measure.shoulderHeight +
    measure.upperArm +
    measure.forearm;

  test("admits a wall top at or below floor + reach", () => {
    assert.ok(admitWallTop(reach, 0, measure, 0.5, "ledge").success);
    assert.ok(admitWallTop(0.2 + reach - 0.1, 0.2, measure, 0.5, "ledge").success);
  });

  test("refuses a wall top beyond floor + reach with the exact feasible range", () => {
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(admitWallTop(0.2 + reach + 0.05, 0.2, measure, 0.5, "ledge"));
    assert.ok(
        error.kind === "reach" &&
        error.axis === "top" &&
        error.value === "ledge" &&
        error.feasible?.kind === "range" &&
        error.feasible.maximum !== null &&
        Math.abs(error.feasible.maximum - reach) < 1e-12,
    );
  });
});
