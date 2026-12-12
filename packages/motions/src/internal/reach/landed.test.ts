import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { landed } from "./landed";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IStrikeProfile } from "./IStrikeProfile";

function speedAt(profile: IStrikeProfile, t: number): number {
  const h: number = 1e-7;
  return (profile.along(t + h) - profile.along(t - h)) / (2 * h);
}

describe("landed", () => {
  test("meets the contact at the stated speed and travels its follow-through", () => {
    // A punch landing at 78% of its peak speed, 8 m/s, following 0.1 m through.
    const profile: IStrikeProfile = requireMotionValue(landed(8, 0.78, 0.1));
    assert.ok(Math.abs(profile.along(0)) < 1e-15);
    assert.ok(Math.abs(speedAt(profile, 0) - 8) < 1e-5, `${speedAt(profile, 0)}`);
    assert.ok(Math.abs(profile.along(profile.after) - 0.1) < 1e-12);
    assert.ok(Math.abs(speedAt(profile, profile.after)) < 1e-4);
    assert.ok(Math.abs(speedAt(profile, -profile.before)) < 1e-4);
  });

  test("peaks past the contact's share of the way at the contact's speed over the share", () => {
    // Speed 30u²(1−u)² D/T peaks at u = 1/2 with 1.875 D/T = speed / impact.
    const profile: IStrikeProfile = requireMotionValue(landed(8, 0.78, 0.1));
    const duration: number = profile.before + profile.after;
    const peakAt: number = duration / 2 - profile.before;
    assert.ok(peakAt < 0, "the peak comes before the contact");
    assert.ok(Math.abs(speedAt(profile, peakAt) - 8 / 0.78) < 1e-4);
  });

  test("lands at the peak when the impact share is whole", () => {
    const profile: IStrikeProfile = requireMotionValue(landed(5, 1, 0.2));
    assert.ok(Math.abs(profile.before - profile.after) < 1e-15);
  });

  test("refuses an impact share outside (0, 1] and a follow-through that is not positive", () => {
    assert.equal(readMotionFinding(landed(8, 0, 0.1)).axis, "impact");
    assert.equal(readMotionFinding(landed(8, 1.01, 0.1)).axis, "impact");
    assert.equal(readMotionFinding(landed(8, 0.78, 0)).axis, "follow");
  });
});
