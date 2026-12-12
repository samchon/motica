import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { readHumanSelfContactRegions } from "./readHumanSelfContactRegions";

describe("readHumanSelfContactRegions", () => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation A helper and its child share their carrying body region.
   * @evidence contracts/development/testing.md#behavioral-verification Two vertices are bound solely to two different helpers in the same chain.
   * @evidence contracts/development/testing.md#independent-expectations The only body bone is the head. Neither nested helper may create a new contact region.
   */
  it("groups a helper chain with the body region that carries it", (): void => {
    const { regions, vertexRegions } = readHumanSelfContactRegions({
      skin: {
        joints: ["head", "rightUpperLid", "rightLowerLid"],
        boneIndices: [1, 0, 0, 0, 2, 0, 0, 0],
        weights: [1, 0, 0, 0, 1, 0, 0, 0],
      },
      helpers: [
        { bone: "rightUpperLid", parent: "head" },
        { bone: "rightLowerLid", parent: "rightUpperLid" },
      ],
      owners: ["face"],
      coordinates: [0, 0, 0, 0, 1, 0],
      lining: new Set(),
      parts: [],
    });
    assert.deepEqual(regions, ["head"]);
    assert.deepEqual([...vertexRegions], [0, 0]);
  });

  it("groups body vertices by dominant joint, the lining and each part", () => {
    const { regions, vertexRegions } = readHumanSelfContactRegions({
      skin: {
        joints: ["hips", "leftUpperArmTwist", "leftUpperArm"],
        rollHelpers: [
          {
            name: "leftUpperArmTwist",
            parent: "leftUpperArm",
            source: "leftUpperArm",
            rest: {
              translation: { x: 0, y: 0, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
            },
            rollAxis: "y",
            weight: -1,
          },
        ],
        boneIndices: [0, 1, 2, 0, 1, 0, 2, 0, 2, 0, 0, 0, 2, 0, 0, 0],
        weights: [
          0.7, 0.2, 0.1, 0, 0.6, 0.3, 0.1, 0, 0.5, 0.5, 0, 0, 0, 1, 0, 0,
        ],
      },
      owners: ["torso", "band.mouth"],
      coordinates: [0, 0, 0, 0, 0.5, 0, 0, 1, 0, 1, 0, 0],
      lining: new Set(["band.mouth"]),
      parts: [
        { name: "eye.globe", vertexCount: 2 },
        { name: "mouth.tongue", vertexCount: 1 },
      ],
    });
    assert.deepEqual(regions, [
      "hips",
      "leftUpperArm",
      "lining",
      "eye.globe",
      "mouth.tongue",
    ]);
    // The twist helper's vertex joins the bone it rolls; equal weights keep
    // the first joint; the lining owner overrides its weights.
    assert.deepEqual(Array.from(vertexRegions), [0, 1, 1, 2, 3, 3, 4]);
  });
});
