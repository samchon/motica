import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieSkinJoint } from "@automovie/interface";

import { swapSkinJointSide } from "./swapSkinJointSide";
import { truncateAndNormalizeWeights } from "./truncateAndNormalizeWeights";

describe("truncateAndNormalizeWeights", (): void => {
  const tied: [AutoMovieSkinJoint, number][] = [
    ["tongueTip", 0.4],
    ["tongueBlade", 0.3],
    ["tongueBladeDorsum", 0.2],
    ["leftTongueBladeMargin", 0.05],
    ["rightTongueBladeMargin", 0.05],
  ];

  test("keeps the four heaviest and normalizes them", (): void => {
    const binding = truncateAndNormalizeWeights(tied, "jaw");
    assert.deepEqual(binding.joints, [
      "tongueTip",
      "tongueBlade",
      "tongueBladeDorsum",
      "leftTongueBladeMargin",
    ]);
    assert.ok(Math.abs(binding.weights.reduce((a, b) => a + b) - 1) < 1e-15);
  });

  test("drops a pair of sides tied at the cut together, given the mirror", (): void => {
    const binding = truncateAndNormalizeWeights(tied, "jaw", swapSkinJointSide);
    assert.deepEqual(binding.joints, [
      "tongueTip",
      "tongueBlade",
      "tongueBladeDorsum",
      "tongueTip",
    ]);
    [0.4, 0.3, 0.2, 0].forEach((w: number, k: number): void =>
      assert.ok(Math.abs(binding.weights[k]! - w / 0.9) < 1e-15),
    );
    assert.ok(Math.abs(binding.discardedMass - 0.1) < 1e-12);
  });

  test("keeps a pair both inside the cut, and a lone side, given the mirror", (): void => {
    const inside = truncateAndNormalizeWeights(
      [
        ["tongueTip", 0.5],
        ["leftTongueBladeMargin", 0.2],
        ["rightTongueBladeMargin", 0.2],
        ["tongueBlade", 0.1],
      ],
      "jaw",
      swapSkinJointSide,
    );
    assert.deepEqual([...inside.joints].sort(), [
      "leftTongueBladeMargin",
      "rightTongueBladeMargin",
      "tongueBlade",
      "tongueTip",
    ]);
    const lone = truncateAndNormalizeWeights(
      [...tied.slice(0, 4), ["rightTongueBladeMargin", 0.01]],
      "jaw",
      swapSkinJointSide,
    );
    assert.equal(lone.joints[3], "leftTongueBladeMargin");
  });
});
