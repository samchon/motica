import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareFlexedRange } from "./prepareFlexedRange";
import type { IAutoMovieJointConstraint } from "@automovie/interface";

describe("prepareFlexedRange", (): void => {
  test("holds the abduction interval without a flexed ceiling", (): void => {
    const range = prepareFlexedRange({ flexion: null, abduction: { min: -10, max: 30 }, twist: null }, "abduction");
    assert.deepEqual(range(90), { min: -10, max: 30 });
  });

  test("raises the ceiling linearly with flexion up to the flexed angle", (): void => {
    const range = prepareFlexedRange({
      flexion: { min: -20, max: 120 },
      abduction: { min: -10, max: 30 },
      abductionFlexed: { flexion: 90, max: 60 },
      twist: null,
    }, "abduction");
    assert.deepEqual(range(45), { min: -10, max: 45 });
    assert.deepEqual(range(180), { min: -10, max: 60 });
  });

  test("keeps the rest interval at or below zero flexion and for a null flexion", (): void => {
    const range = prepareFlexedRange({
      flexion: { min: -20, max: 120 },
      abduction: { min: -10, max: 30 },
      abductionFlexed: { flexion: 90, max: 60 },
      twist: null,
    }, "abduction");
    assert.deepEqual(range(-15), { min: -10, max: 30 });
    assert.deepEqual(range(null), { min: -10, max: 30 });
  });

  test("keeps an immobile abduction immobile", (): void => {
    const range = prepareFlexedRange({
      flexion: null,
      abduction: null,
      abductionFlexed: { flexion: 90, max: 60 },
      twist: null,
    }, "abduction");
    assert.equal(range(45), null);
  });

  test("raises the external-rotation ceiling with flexion and keeps internal rotation", (): void => {
    const constraint: IAutoMovieJointConstraint = {
      flexion: { min: -30, max: 120 },
      abduction: { min: -30, max: 45 },
      abductionFlexed: { flexion: 90, max: 60 },
      twist: { min: -45, max: 45 },
      twistFlexed: { flexion: 90, max: 60 },
    };
    const twist = prepareFlexedRange(constraint, "twist");
    assert.deepEqual(twist(0), { min: -45, max: 45 });
    assert.deepEqual(twist(45), { min: -45, max: 52.5 });
    assert.deepEqual(twist(120), { min: -45, max: 60 });
    assert.deepEqual(prepareFlexedRange(constraint, "abduction")(45), { min: -30, max: 52.5 });
  });

  test("reads each axis only from its own coupling", (): void => {
    const constraint: IAutoMovieJointConstraint = {
      flexion: { min: -30, max: 120 },
      abduction: { min: -30, max: 45 },
      abductionFlexed: { flexion: 90, max: 60 },
      twist: { min: -45, max: 45 },
    };
    assert.deepEqual(prepareFlexedRange(constraint, "twist")(90), { min: -45, max: 45 });
    assert.deepEqual(
      prepareFlexedRange({ ...constraint, abductionFlexed: null, twistFlexed: { flexion: 90, max: 60 } }, "abduction")(90),
      { min: -30, max: 45 },
    );
  });
});


test("abductionRange widens the upper abduction bound linearly with flexion", (): void => {
  /** Rounding of one interpolation. */
  const ROUNDING: number = 1e-12;

  /** Abduction -10..20, widening to 60 at 90 degrees of flexion. */
  const FLEXED: IAutoMovieJointConstraint = {
    flexion: null,
    abduction: { min: -10, max: 20 },
    abductionFlexed: { flexion: 90, max: 60 },
    twist: null,
  };

  const read = prepareFlexedRange(FLEXED, "abduction");
  const half = read(45);
  assert.equal(
    half !== null && nclose(half.max, 40, ROUNDING) && half.min === -10,
    true,
    "half share",
  );
  assert.deepEqual(read(200)!.max, 60, "a clamped share");
  assert.deepEqual(
    [read(null), read(0)],
    [
      { min: -10, max: 20 },
      { min: -10, max: 20 },
    ],
    "no flexion",
  );
  assert.equal(
    prepareFlexedRange({
      ...FLEXED,
      abduction: null,
    }, "abduction")(45) === null &&
      prepareFlexedRange({
        ...FLEXED,
        abductionFlexed: null,
      }, "abduction")(45)!.max === 20,
    true,
    "no range or no rule",
  );
});
