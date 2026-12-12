import assert from "node:assert/strict";
import type { IAutoMovieMesh, IAutoMovieSignedMeshQueryHit } from "@automovie/interface";
import { test } from "vitest";

import { fitHumanTongueContact } from "./fitHumanTongueContact";
import { prepareHumanSkinTargetShape } from "./prepareHumanSkinTargetShape";

/** A blade with material ahead of the contact landmark and a planar wall. */
function blade(wall: number): Float64Array {
  const tongue: IAutoMovieMesh = {
    positions: [0, 0, 0, 0.01, 0, 0, 0.015, 0, 0, 0.01, 0, 0.001],
    normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    indices: [0, 3, 1, 1, 3, 2], uvs: null, skin: null,
  };
  const posed: Float64Array = Float64Array.from(tongue.positions);
  fitHumanTongueContact({
    tongue, name: "contact", original: undefined, carried: posed.slice(),
    teeth: undefined, tip: true, posed, vertices: [0, 1, 2, 3],
    matrices: Float64Array.from({ length: 36 }, (_: unknown, i: number): number =>
      Number(i % 9 === 0 || i % 9 === 4 || i % 9 === 8)),
    point: [0.01, 0, 0], target: [0.02, 0.005, 0], radius: 0.01,
    shape: prepareHumanSkinTargetShape({
      positions: tongue.positions, indices: tongue.indices!, normals: tongue.normals!,
    }),
    query: (p: readonly number[]): IAutoMovieSignedMeshQueryHit => ({
      distance: Math.abs(wall - p[0]!), signedDistance: wall - p[0]!,
      normal: [-1, 0, 0], point: [wall, p[1]!, p[2]!], triangle: 0,
      feature: "face", boundary: false,
    }),
  });
  return posed;
}

/**
 * @evidence contracts/development/testing.md#behavioral-verification Advance a landmark behind the tip by twice its distance to the next section.
 * @evidence contracts/development/testing.md#independent-expectations The next section starts in front of the landmark and must still be in front after the slide.
 */
test("the forward blade does not reverse at the contact landmark", (): void => {
  const points: Float64Array = blade(0.04);
  assert.ok(points[6]! > points[3]!);
});

/**
 * @evidence contracts/development/testing.md#behavioral-verification Advance past a vertical wall where changing only the height cannot find the air side.
 * @evidence contracts/development/testing.md#independent-expectations The entire blade starts on the near side of the plane and no vertex may cross it.
 */
test("the advance stops when the entire translated column is outside", (): void => {
  const points: Float64Array = blade(0.018);
  for (let i: number = 0; i < points.length; i += 3)
    assert.ok(points[i]! < 0.018);
  assert.ok(points[6]! > points[3]!);
});
