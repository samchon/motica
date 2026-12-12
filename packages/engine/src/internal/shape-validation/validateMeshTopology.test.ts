import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMesh } from "@automovie/interface";

import { validateMeshTopology } from "./validateMeshTopology";

// A unit tetrahedron wound outward: every edge appears once in each direction.
const TETRA_POSITIONS: number[] = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
const TETRA: number[] = [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3];
const mesh = (positions: number[], indices: number[] | null): IAutoMovieMesh => ({ positions, normals: null, uvs: null, indices, skin: null });

describe("validateMeshTopology", (): void => {
  test("succeeds for a closed shell and treats closure as optional by default", (): void => {
    assert.equal(validateMeshTopology({ mesh: mesh(TETRA_POSITIONS, TETRA) }).success, true);
    assert.equal(validateMeshTopology({ mesh: mesh(TETRA_POSITIONS, TETRA.slice(0, 9)) }).success, true);
  });

  test("fails an open shell at the indices of the given path when closure is expected", (): void => {
    const result = validateMeshTopology({ mesh: mesh(TETRA_POSITIONS, TETRA.slice(0, 9)), path: "$m", expectClosed: true });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ kind, path }) => [kind, path]), [
      ["topology", "$m.indices"],
      ["topology", "$m.indices"],
      ["topology", "$m.indices"],
    ]);
  });
});
