import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieBodyMeasure } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanGap } from "./humanGap";

type Measure = Pick<
  IAutoMovieBodyMeasure,
  | "upperArm"
  | "forearm"
  | "hand"
  | "shoulderHeight"
  | "chestDepth"
  | "waistHeight"
  | "chestHeight"
>;

const person: Measure = {
  upperArm: 0.3,
  forearm: 0.25,
  hand: 0.2,
  shoulderHeight: 1.4,
  chestDepth: 0.2,
  waistHeight: 1,
  chestHeight: 1.2,
};

/**
 * The chest-front-to-palm reach at a palm height with the elbow flexed 35°:
 * the law of cosines over the upper arm and the forearm plus 0.4 of the hand,
 * its horizontal share below the shoulder, less half the chest depth.
 */
function reach(measure: Measure, height: number): number {
  const a: number = measure.upperArm;
  const b: number = measure.forearm + 0.4 * measure.hand;
  const d2: number = a * a + b * b + 2 * a * b * Math.cos((35 * Math.PI) / 180);
  const dy: number = measure.shoulderHeight - height;
  return Math.sqrt(d2 - dy * dy) - measure.chestDepth / 2;
}

test("passes a positive metre request through and refuses one that is not", () => {
  assert.equal(requireMotionValue(humanGap(0.5, person)), 0.5);
  for (const request of [0, -1]) {
    const finding: IAutoMovieMotionError = readMotionFinding(humanGap(request, person));
    assert.equal(finding.path, "at");
    assert.equal(finding.value, request);
    assert.deepEqual(finding.feasible, {
      kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum",
    });
  }
});

test("hands over where both palms meet between the waists and chests", () => {
  // The handover height is the mean of both people's waist and chest heights.
  assert.ok(Math.abs(requireMotionValue(humanGap("handing", person)) - 2 * reach(person, 1.1)) < 1e-12);
  const taller: Measure = {
    ...person,
    shoulderHeight: 1.5,
    waistHeight: 1.1,
    chestHeight: 1.3,
  };
  const height: number = (1 + 1.2 + 1.1 + 1.3) / 4;
  assert.ok(
    Math.abs(
      requireMotionValue(humanGap("handing", person, taller)) -
        (reach(person, height) + reach(taller, height)),
    ) < 1e-12,
  );
  // The gap is symmetric in the two people.
  assert.equal(
    requireMotionValue(humanGap("handing", person, taller)),
    requireMotionValue(humanGap("handing", taller, person)),
  );
});

test("refuses a handover whose palms cannot meet ahead of the chests", () => {
  // Arms far shorter than the shoulder's height above the handover height
  // leave each reach at minus half the chest depth.
  const short: Measure = { ...person, upperArm: 0.05, forearm: 0.05, hand: 0.05 };
  const finding: IAutoMovieMotionError = readMotionFinding(humanGap("handing", short));
  assert.equal(finding.kind, "reach");
  assert.equal(finding.path, "at");
});
