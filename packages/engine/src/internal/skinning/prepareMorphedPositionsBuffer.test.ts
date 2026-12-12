import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMesh } from "@automovie/interface";

import { prepareMorphedPositionsBuffer } from "./prepareMorphedPositionsBuffer";

// Three vertices; one target moves the second and third, the other the first.
const DENSE: IAutoMovieMesh = {
  positions: [0, 0, 0, 1, 1, 1, 2, 2, 2],
  normals: null,
  uvs: null,
  indices: null,
  skin: null,
  targets: [
    { name: "lift", positions: [0, 0, 0, 0, 3, 0, 0, 0, -1], normals: null },
    { name: "push", positions: [2, 0, 0, 0, 0, 0, 0, 0, 0], normals: null },
  ],
};
const SPARSE: IAutoMovieMesh = {
  ...DENSE,
  targets: [
    { name: "lift", indices: [1, 2], positions: [0, 3, 0, 0, 0, -1], normals: null },
    { name: "push", indices: [0], positions: [2, 0, 0], normals: null },
  ],
};

describe("prepareMorphedPositionsBuffer", () => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation A post-strain morph is a vector in the original target order. It cannot include the rest point or change the driven base used by the solver.
   * @evidence contracts/development/testing.md#behavioral-verification Sample both dense and sparse data through one prepared reader per layout. Alternate a driven point, an independent signed residual and an inactive residual.
   * @evidence contracts/development/testing.md#independent-expectations With a lift weight of minus one half, the middle Y and last Z change by minus 1.5 and plus 0.5. A quarter push adds 0.5 on the first X. All unaffected components remain zero.
   */
  test("keeps a displacement separate from the driven positions", (): void => {
    for (const mesh of [DENSE, SPARSE]) {
      const read: ReturnType<typeof prepareMorphedPositionsBuffer> =
        prepareMorphedPositionsBuffer(mesh);
      const points: Float64Array = read([1]);
      const vectors: Float64Array = new Float64Array(9).fill(1);
      assert.equal(read([-0.5, 0.25], vectors), vectors);
      assert.deepEqual([...vectors], [0.5, 0, 0, 0, -1.5, 0, 0, 0, 0.5]);
      assert.deepEqual(read(undefined, vectors), new Float64Array(9));
      assert.deepEqual([...points], [0, 0, 0, 1, 4, 1, 2, 2, 1]);
    }
  });

  test("a sparse target adds its deltas at its listed vertices, as its dense form does", () => {
    const sparse = prepareMorphedPositionsBuffer(SPARSE);
    const dense = prepareMorphedPositionsBuffer(DENSE);
    assert.deepEqual([...sparse([0.5, 0.25])], [0.5, 0, 0, 1, 2.5, 1, 2, 2, 1.5]);
    assert.deepEqual([...sparse([0.5, 0.25])], [...dense([0.5, 0.25])]);
    assert.deepEqual([...sparse([0, 1])], [...dense([0, 1])]);
  });

  test("returns the rest positions when no listed target has weight", () => {
    const morphed = prepareMorphedPositionsBuffer(SPARSE);
    assert.deepEqual([...morphed(undefined)], DENSE.positions);
    assert.deepEqual([...morphed([0, undefined])], DENSE.positions);
  });
});
