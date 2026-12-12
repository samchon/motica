import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintViolation,
  IAutoMovieMesh,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import {
  AutoMovieEngineGeometry,
  AutoMovieEngineShapeValidation,
} from "../index";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { violationCount } from "../internal/test/archetypes/violationCount";

describe("AutoMovieEngineShapeValidation.validateMeshTopology", (): void => {
  /**
   * `validateMeshTopology` welds coincident positions and refuses a triangle mesh
   * that is not 2-manifold or whose neighbours wind a shared edge alike, and with
   * `expectClosed` one with boundary edges; it leaves malformed buffers to model
   * admission.
   *
   * Fixture: the unit square's corners v0..v3 at z = 0 and v4 = (0, 0, 1); the
   * tetrahedron (0,0,0), (1,0,0), (0,1,0), (0,0,1) wound outward.
   *
   * Scenarios:
   *
   * 1. Two triangles sharing an edge oppositely pass; under `expectClosed` their
   *    open edges are a topology finding at `$input.indices`.
   * 2. Three triangles on edge 0-1 are a "2-manifold" finding (rooted at
   *    `$mesh.indices` under path `$mesh`); two winding 0-1 alike are a "flipped"
   *    finding.
   * 3. A triangle with a repeated vertex is skipped; one unindexed triangle passes
   *    with the defaults.
   * 4. Empty positions, index 9 or -1, two indices and a ragged position buffer give
   *    no topology verdict.
   * 5. The tetrahedron passes with and without `expectClosed`; without one face it
   *    passes, and under `expectClosed` reports exactly its three open edges.
   * 6. A tessellated unit box (corners emitted per face, more than eight vertices)
   *    is watertight once welded.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers welded topology, winding, manifoldness and open-boundary requirements with malformed-buffer controls.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateMeshTopology on handwritten triangle meshes and a tessellated box, including `expectClosed` and an explicit path.
   * @evidence contracts/development/testing.md#independent-expectations Opposite directed uses of an edge pair correctly, same direction disagrees, and three uses are non-manifold. Removing a tetrahedral face exposes exactly three edges, while duplicate face corners of a box weld to its closed shell.
   */
  test("`validateMeshTopology` welds coincident positions and refuses a triangle mesh that is not 2-manifold or whose neighbours wind a shared edge alike, and with `expectClosed` one with boundary edges", (): void => {
    function mesh(positions: number[], indices: number[] | null): IAutoMovieMesh {
      return {
        positions,
        normals: null,
        uvs: null,
        indices,
        skin: null,
      };
    }
    const P: number[] = [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1];
    function topo(
      m: IAutoMovieMesh,
      expectClosed: boolean = false,
    ): IAutoMovieConstraintValidation {
      return AutoMovieEngineShapeValidation.validateMeshTopology({
        mesh: m,
        expectClosed,
      });
    }
    function says(result: IAutoMovieConstraintValidation, word: string): boolean {
      return (
        result.success === false &&
        result.errors.some((v: IAutoMovieConstraintViolation): boolean =>
          v.expected.includes(word),
        )
      );
    }
    function pass(label: string, result: IAutoMovieConstraintValidation): void {
      return assert.deepEqual(result, { success: true, value: null }, label);
    }

    // 1.
    const pair: IAutoMovieMesh = mesh(P.slice(0, 12), [0, 1, 2, 1, 3, 2]);
    pass("open pair", topo(pair));
    assert.ok(hasViolation(topo(pair, true), "topology", "$input.indices"), "open pair closed");

    // 2.
    const fin: IAutoMovieMesh = mesh(P, [0, 1, 2, 1, 0, 3, 0, 1, 4]);
    assert.ok(says(topo(fin), "2-manifold") &&
        hasViolation(topo(fin), "topology", "$input.indices"), "fin");
    assert.ok(hasViolation(
        AutoMovieEngineShapeValidation.validateMeshTopology({
          mesh: fin,
          path: "$mesh",
        }),
        "topology",
        "$mesh.indices",
      ), "explicit path");
    assert.ok(says(topo(mesh(P.slice(0, 12), [0, 1, 2, 0, 1, 3])), "flipped"), "flipped");

    // 3.
    pass("degenerate", topo(mesh(P, [0, 1, 2, 3, 3, 4])));
    pass(
      "soup",
      AutoMovieEngineShapeValidation.validateMeshTopology({
        mesh: mesh(P.slice(0, 9), null),
      }),
    );

    // 4.
    pass("empty", topo(mesh([], [])));
    pass("index 9", topo(mesh(P.slice(0, 9), [0, 1, 9])));
    pass("index -1", topo(mesh(P.slice(0, 9), [0, 1, -1])));
    pass("two indices", topo(mesh(P.slice(0, 9), [0, 1])));
    pass("ragged positions", topo(mesh([0, 0, 0, 1], null)));

    // 5.
    const tetra: number[] = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
    const closed: IAutoMovieMesh = mesh(
      tetra,
      [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3],
    );
    pass("tetra", topo(closed));
    pass("tetra closed", topo(closed, true));
    const open: IAutoMovieMesh = mesh(tetra, [0, 2, 1, 0, 1, 3, 0, 3, 2]);
    pass("open tetra", topo(open));
    const exposed: IAutoMovieConstraintValidation = topo(open, true);
    assert.ok(hasViolation(exposed, "topology", "$input.indices") &&
        violationCount(exposed) === 3, "three open edges");

    // 6.
    const box: IAutoMovieMesh = AutoMovieEngineGeometry.tessellateToMesh({
      type: "box",
      width: 1,
      height: 1,
      depth: 1,
    });
    assert.ok(box.positions.length / 3 > 8, "box has duplicated corners");
    pass("welded box", topo(box, true));
  });
});
