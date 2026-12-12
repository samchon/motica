import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraMapInput,
  IAutoMovieRecoveryCameraSetObservation,
} from "@automovie/interface";

import { createRecoveryMapInput } from "../test/recovery/createRecoveryMapInput";
import { recoveryCancellation } from "../cancellation/recoveryCancellation";
import { observeRecoveryCameraSet } from "./observeRecoveryCameraSet";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("observeRecoveryCameraSet", (): void => {
  // An 8 px block pattern hashed per block keeps one detectable feature in a
  // 55 px image and two in a 56 px image under a two-feature cap.
  const set: IAutoMovieRecoveryCameraMapInput = createRecoveryMapInput(1, 1);
  function viewAt(index: number, size: number): IAutoMovieRecoveryCameraMapInput["views"][number] {
    const rgb8: Uint8Array = new Uint8Array(3 * size * size);
    for (let y: number = 0; y < size; y++)
      for (let x: number = 0; x < size; x++) {
        const level: number = 20 + (((Math.imul(Math.floor(x / 8), 73856093) ^ Math.imul(Math.floor(y / 8), 19349663)) >>> 0) % 200);
        const pixel: number = 3 * (y * size + x);
        rgb8.fill(level, pixel, pixel + 3);
      }
    return { ...set.views[index], width: size, height: size, rgb8 };
  }
  const oneFirst = viewAt(0, 55);
  const oneSecond = viewAt(1, 55);
  const twoFirst = viewAt(0, 56);
  const twoSecond = viewAt(1, 56);
  const blank = set.views[0];
  const seedBudget = { ...set.seedBudget, maxFeatures: 2 };

  test("keeps completed views and pairs with only the comparisons already made", (): void => {
    const result: ReturnType<typeof observeRecoveryCameraSet> = observeRecoveryCameraSet(
      [twoFirst, twoSecond, viewAt(2, 56)],
      set.seedPolicy,
      seedBudget,
      24,
      (phase: string, completed: number): ReturnType<typeof recoveryCancellation> | undefined =>
        phase === "descriptor-matching" && completed === 1 ? recoveryCancellation(phase) : undefined,
    );
    assert.ok(!result.success);
    assert.equal(result.errors[0]?.path, "descriptor-matching");
    assert.equal(result.value?.features.length, 3);
    assert.equal(result.value?.pairs.length, 1);
    assert.deepEqual([result.value?.pairs[0]?.first, result.value?.pairs[0]?.second], [0, 1]);
    assert.equal(result.value?.descriptorComparisons, 8);
  });

  test("charges exactly the reciprocal descriptor comparisons of each feature pair", (): void => {
    type View = IAutoMovieRecoveryCameraMapInput["views"][number];
    const cases: [View, View, number[], number][] = [
      [oneFirst, oneSecond, [1, 1], 0],
      [oneFirst, twoSecond, [1, 2], 2],
      [twoFirst, oneSecond, [2, 1], 2],
      [twoFirst, twoSecond, [2, 2], 8],
      [blank, twoSecond, [0, 2], 0],
    ];
    for (const [first, second, counts, expected] of cases) {
      const phases: string[] = [];
      const result: IAutoMovieRecoveryCameraSetObservation = requireRecoveryValue(observeRecoveryCameraSet(
        [first, second],
        set.seedPolicy,
        seedBudget,
        Math.max(1, expected),
        (phase: string, completed: number, total: number): undefined => {
          phases.push(`${phase} ${completed}/${total}`);
        },
      ));
      assert.deepEqual(
        [result.features.map((feature) => feature.points.length), result.descriptorComparisons, result.pairs.map((pair) => [pair.first, pair.second])],
        [[...counts], expected, [[0, 1]]],
        `${counts.join("/")} features`,
      );
      assert.deepEqual(phases, ["image-features 0/2", "image-features 1/2", "image-features 2/2", "descriptor-matching 0/1", "descriptor-matching 1/1"]);
      if (expected > 0) {
        const limited: ReturnType<typeof observeRecoveryCameraSet> = observeRecoveryCameraSet(
          [first, second], set.seedPolicy, seedBudget, expected - 1, (): undefined => undefined,
        );
        assert.ok(!limited.success, `one fewer comparison than required for ${counts.join("/")}`);
        assert.match(limited.errors[0]!.reason, /aggregate descriptor pair budget exhausted/u);
        assert.equal(limited.errors[0]?.path, "$input.maximumComparisons");
        assert.deepEqual(limited.errors[0]?.value, { required: expected, limit: expected - 1 });
        assert.deepEqual(limited.value?.features, result.features);
        assert.deepEqual(limited.value?.pairs, []);
        assert.equal(limited.value?.descriptorComparisons, 0);
      }
    }
  });
});
