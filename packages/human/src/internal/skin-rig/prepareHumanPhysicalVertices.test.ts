import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { prepareHumanPhysicalVertices } from "./prepareHumanPhysicalVertices";

describe("physical skin vertices", (): void => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation Unique vertices keep the mesh's default position welding.
   * @evidence contracts/development/testing.md#behavioral-verification Run the seam mapping with three independent physical points.
   * @evidence contracts/development/testing.md#independent-expectations No point occurs twice, so no source table belongs on this mesh.
   */
  test("omits correspondence when no point is shared", (): void => {
    assert.equal(prepareHumanPhysicalVertices(Int32Array.of(0, 1, 2)), undefined);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Interleaved visits distinguish the first occurrence from the first copy.
   * @evidence contracts/development/testing.md#behavioral-verification Compare both source records and every render vertex's reference.
   * @evidence contracts/development/testing.md#independent-expectations The copies at indices 2 and 4 first identify the two seams, in that order.
   */
  test("numbers shared points on their second visit and reuses each ID", (): void => {
    // Vertex 1 gets a copy before vertex 0. Vertex 3 remains independent.
    assert.deepEqual(
      prepareHumanPhysicalVertices(Int32Array.of(0, 1, 1, 3, 0, 1, 0)),
      {
        sources: [
          { domain: "human.skin.seam", id: 0 },
          { domain: "human.skin.seam", id: 1 },
        ],
        vertices: [1, 0, 0, null, 1, 0, 1],
      },
    );
  });
});
