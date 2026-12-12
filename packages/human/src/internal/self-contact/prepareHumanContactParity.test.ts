import assert from "node:assert/strict";
import type { IAutoMovieMesh } from "@automovie/interface";
import { test } from "vitest";

import type { HumanContactPieceVisitor } from "./HumanContactPieceVisitor";
import { prepareHumanContactParity } from "./prepareHumanContactParity";

/**
 * @evidence contracts/development/common.md#meaningful-documentation A complete body read cannot hide a missing oral part on a later pose.
 * @evidence contracts/development/testing.md#behavioral-verification Compare two pieces sharing a seam and a separate non-indexed tongue, then omit one source at a time.
 * @evidence contracts/development/testing.md#independent-expectations Both triangles require four distinct corners. The unused fifth body position never appears. Every tongue corner must appear in every reading. A two-micrometre shift exceeds the one-micrometre allowance.
 */
test("contact parity requires every drawn source of every skinned part on each pose", (): void => {
  const bodyMesh: IAutoMovieMesh = {
    positions: [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 2, 2, 2],
    indices: [0, 1, 2, 1, 3, 2],
    normals: null,
    uvs: null,
    skin: null,
  };
  const tongue: IAutoMovieMesh = {
    ...bodyMesh,
    positions: [0, 0, 1, 1, 0, 1, 0, 1, 1],
    indices: null,
  };
  const compare: ReturnType<typeof prepareHumanContactParity> =
    prepareHumanContactParity({
      bodyMesh,
      mouthMeshes: [
        {
          name: "mouth.tongue",
          bone: "jaw",
          material: "human.tongue",
          mesh: tongue,
        },
      ],
    });
  function sample(corners: number[], draw: number | null): string {
    return compare(
      "pose",
      (part: string): number[] =>
        part === "body" ? bodyMesh.positions : tongue.positions,
      (visit: HumanContactPieceVisitor): void => {
        for (const indices of [[0, 1, 2], corners])
          visit(
            "body",
            Int32Array.from(indices),
            Float32Array.from(
              indices.flatMap((v: number): number[] =>
                bodyMesh.positions.slice(3 * v, 3 * v + 3),
              ),
            ),
          );
        if (draw !== null) {
          const actual: Float32Array = Float32Array.from(tongue.positions);
          actual[0] = draw;
          visit("mouth.tongue", undefined, actual);
        }
      },
    ).code;
  }
  assert.equal(sample([1, 3, 2], 0), "aligned");
  assert.equal(sample([1, 1, 2], 0), "incomplete");
  assert.equal(sample([1, 3, 2], 2e-6), "mismatch");
  assert.equal(sample([1, 3, 2], NaN), "incomplete");
  assert.equal(sample([1, 3, 2], null), "incomplete");
});
