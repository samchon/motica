import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieGeometryError,
  IAutoMovieMeshQueryBudget,
  IAutoMovieMeshSeparationQuery,
  IAutoMovieMeshSeparationResult,
  IAutoMovieMeshSeparationVerdict,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { buildMeshSeparationQuery } from "./buildMeshSeparationQuery";

describe("buildMeshSeparationQuery", () => {
  test("projects each query corner once per axis however many boxes the walk visits", () => {
    // 192 small triangles on a ring of radius 10 m around a unit cube. The
    // ring's box holds the cube on every axis, while each leaf's arc of
    // 22.5 degrees clears it along x or y, so no triangle is ever examined.
    const positions: number[] = [];
    const indices: number[] = [];
    for (let at: number = 0; at < 192; ++at) {
      const angle: number = (2 * Math.PI * at) / 192;
      const x: number = 10 * Math.cos(angle);
      const y: number = 10 * Math.sin(angle);
      positions.push(x, y, 0, x + 0.05, y, 0, x, y + 0.05, 0);
      indices.push(3 * at, 3 * at + 1, 3 * at + 2);
    }
    const built: ReturnType<typeof buildMeshSeparationQuery> = buildMeshSeparationQuery(
      positions,
      indices,
      "source",
    );
    assert.ok(built.success);
    const query: IAutoMovieMeshSeparationQuery = built.value;
    let reads: number = 0;
    function counted(x: number, y: number, z: number): IAutoMovieVector3 {
      return {
        get x(): number {
          ++reads;
          return x;
        },
        get y(): number {
          ++reads;
          return y;
        },
        get z(): number {
          ++reads;
          return z;
        },
      };
    }
    // The first corner is the projection origin; only the other seven count.
    const cube: IAutoMovieVector3[] = [{ x: -0.5, y: -0.5, z: -0.5 }];
    for (let corner: number = 1; corner < 8; ++corner)
      cube.push(
        counted(
          corner & 1 ? 0.5 : -0.5,
          corner & 2 ? 0.5 : -0.5,
          corner & 4 ? 0.5 : -0.5,
        ),
      );
    for (const refute of [false, true]) {
      reads = 0;
      const budget: IAutoMovieMeshQueryBudget = { remaining: 1000 };
      if (refute) {
        const separated: IAutoMovieResult<IAutoMovieMeshSeparationVerdict, IAutoMovieGeometryError, null> =
          query.separated(cube, { clearance: 1, budget });
        assert.ok(separated.success);
        assert.deepEqual(separated.value, {
          certified: true,
          witness: -1,
        });
      } else {
        const measured: ReturnType<IAutoMovieMeshSeparationQuery> = query(cube, {
          clearance: 1,
          budget,
        });
        assert.ok(measured.success);
        const result: IAutoMovieMeshSeparationResult = measured.value;
        assert.deepEqual([result.certified, result.triangle], [true, -1]);
        // The root and its branches overlap the cube, so the walk descends.
        assert.ok(result.examined > 3);
        assert.equal(result.examined, 1000 - budget.remaining);
      }
      // The root tries all three axes: 7 corners x 3 axes, once per walk.
      assert.equal(reads, 21);
    }
  });

  test("keeps the projections of interleaved walks apart", () => {
    const built: ReturnType<typeof buildMeshSeparationQuery> = buildMeshSeparationQuery(
      [0, 0, 0, 2, 0, 0, 0, 2, 0],
      [0, 1, 2],
      "source",
    );
    assert.ok(built.success);
    const query: IAutoMovieMeshSeparationQuery = built.value;
    // 1 m above, the box alone proves 0.5 m; on the face, nothing does. A
    // projection kept from the previous walk would certify the touching point.
    const above: IAutoMovieVector3[] = [{ x: 0.5, y: 0.5, z: 1 }];
    const touching: IAutoMovieVector3[] = [{ x: 0.5, y: 0.5, z: 0 }];
    for (const [points, certified] of [
      [above, true],
      [touching, false],
      [above, true],
    ] as const) {
      const measured: ReturnType<IAutoMovieMeshSeparationQuery> = query(points, {
        clearance: 0.5,
        budget: { remaining: 100 },
      });
      assert.ok(measured.success);
      const result: IAutoMovieMeshSeparationResult = measured.value;
      assert.deepEqual(
        [result.certified, result.triangle],
        [certified, certified ? -1 : 0],
      );
      // A box proof spends the root visit alone.
      if (certified) assert.equal(result.examined, 1);
    }
  });
});
