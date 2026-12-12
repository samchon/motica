import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryImageFeaturesExtraction, IAutoMovieRecoveryImageFeaturesMatching } from "@automovie/interface";

import { matchRecoveryImageFeatures } from "./matchRecoveryImageFeatures";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("matchRecoveryImageFeatures", (): void => {
  test("keeps unique reciprocal choices in first-image order and refuses the exact workload cap overrun", (): void => {
    const left = [feature([1], 5), feature([0, 1], 7), feature([0, 0, 1], 9)];
    const right = [feature([0, 1], 10), feature([1], 12), feature([0, 0, 0, 1], 14)];
    assert.deepEqual(requireRecoveryValue(matchRecoveryImageFeatures(left, right, 0.75, 9)), [
      { firstIndex: 0, secondIndex: 1, first: [5, 0], second: [12, 0], squaredDescriptorDistance: 0, descriptorDistanceRatio: 0 },
      { firstIndex: 1, secondIndex: 0, first: [7, 0], second: [10, 0], squaredDescriptorDistance: 0, descriptorDistanceRatio: 0 },
    ]);
    assertBudget(matchRecoveryImageFeatures(left, right, 0.75, 8), 9);
    assert.deepEqual(requireRecoveryValue(matchRecoveryImageFeatures(left, right.slice(0, 1), 0.75, 0)), []);
  });

  test("treats exactly half the alternative distance as equality at the strict ratio gate", (): void => {
    const left = [feature([1], 1)];
    const right = [feature([0.75, 0.5, 0.25, 0.25, 0.25], 2), feature([0, 1], 3)];
    // Both descriptors are unit length, with query inner products 3/4 and 0.
    assert.deepEqual(requireRecoveryValue(matchRecoveryImageFeatures(left, right, 0.5, 2)), []);
    assert.deepEqual(requireRecoveryValue(matchRecoveryImageFeatures(left, right, 0.51, 2)), [{
      firstIndex: 0, secondIndex: 0, first: [1, 0], second: [2, 0],
      squaredDescriptorDistance: 0.5, descriptorDistanceRatio: 0.5,
    }]);
  });

  test("selects reciprocal nearest descriptors under exact comparison limits", (): void => {
    const first = [located(0, 10, 20), located(1, 30, 40)];
    const second = [located(1, 31, 41), located(0, 11, 21)];
    const matches: IAutoMovieRecoveryImageFeaturesMatching.IResult =
      requireRecoveryValue(matchRecoveryImageFeatures(first, second, 0.8, 100));
    assert.deepEqual(
      matches.map((match) => [match.firstIndex, match.secondIndex]),
      [[0, 1], [1, 0]],
      "first crosses to second",
    );
    assert.deepEqual(matches[0]!.second, [11, 21], "pixel points");
    assert.equal(matches[0]!.squaredDescriptorDistance, 0, "exact descriptors");
    assert.equal(matches[0]!.descriptorDistanceRatio, 0, "exact descriptors");
    assert.deepEqual(
      requireRecoveryValue(matchRecoveryImageFeatures(first, [located(0, 11, 21), located(0, 12, 22)], 0.8, 100)),
      [],
      "repeated descriptors match nothing",
    );
    assertBudget(matchRecoveryImageFeatures(first, second, 0.8, 3), 4);
    assert.deepEqual(requireRecoveryValue(matchRecoveryImageFeatures(first, first.slice(0, 1), 0.8, 0)), [], "singleton target");
    assert.deepEqual(
      requireRecoveryValue(matchRecoveryImageFeatures(first.slice(0, 1), second, 0.8, 2)).map(
        (match: IAutoMovieRecoveryImageFeaturesMatching.IResult[number]): number[] => [match.firstIndex, match.secondIndex],
      ),
      [[0, 1]],
      "one source and two targets retain the best ranked pair",
    );
    assertBudget(matchRecoveryImageFeatures(first.slice(0, 1), second, 0.8, 1), 2);
  });
});

/** One comparison short must refuse the search before producing any correspondence. */
function assertBudget(result: ReturnType<typeof matchRecoveryImageFeatures>, required: number): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.kind, "camera-budget");
  assert.equal(result.errors[0]?.path, "$input.maxPairs");
  assert.deepEqual(result.errors[0]?.value, { required, limit: required - 1 });
  assert.match(result.errors[0]!.reason, /descriptor pair budget exhausted/u);
}

/** A feature at a pixel whose descriptor is one unit channel. */
function located(channel: number, x: number, y: number): IAutoMovieRecoveryImageFeaturesExtraction.IResultPoint {
  const descriptor: Float64Array = new Float64Array(128);
  descriptor[channel] = 1;
  return { point: [x, y], scale: 1, orientationRadians: 0, response: 1, descriptor };
}

function feature(coefficients: readonly number[], x: number): IAutoMovieRecoveryImageFeaturesExtraction.IResultPoint {
  const descriptor: Float64Array = new Float64Array(128);
  descriptor.set(coefficients);
  return { point: [x, 0], scale: 1, orientationRadians: 0, response: 1, descriptor };
}
