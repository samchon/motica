import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { throwsError } from "@automovie/config";
import { AutoMovieEngineCurve, AutoMovieEngineGeometry } from "../index";
import type { IAutoMovieCubicBezierCurve64, IAutoMovieMesh } from "@automovie/interface";


describe("geometry numeric admission", () => {
  test("bounds cubic length integration over admitted panel counts and coordinate scales", (): void => {
    const curve = AutoMovieEngineCurve;

    const line: IAutoMovieCubicBezierCurve64 = {
      type: "cubicBezier",
      name: "unit-line",
      closed: false,
      unit: "mm",
      phaseUnit: "normalized",
      phaseIntervals: [1],
      spans: [
        [
          [0, 0, 0],
          [1 / 3, 0, 0],
          [2 / 3, 0, 0],
          [1, 0, 0],
        ],
      ],
    };
    assert.deepStrictEqual(
      curve.measureCubicCurveLength64(line),
      { lengthMm: 1, differenceMm: 0 },
      "unit-speed cubic length",
    );
    assert(
      Math.abs(curve.measureCubicCurveLength64(line, 1024).lengthMm - 1) < 1e-12,
      "largest admitted panel count",
    );
    for (const panels of [0, 1025])
      assert(
        throwsError(
          () => curve.measureCubicCurveLength64(line, panels),
          "integer in [1,1024]",
        ),
        "invalid panel count",
      );
    const large = Number.MAX_VALUE;
    assert(
      throwsError(
        () =>
          curve.measureCubicCurveLength64({
            ...line,
            spans: [
              [
                [-large, 0, 0],
                [large, 0, 0],
                [-large, 0, 0],
                [large, 0, 0],
              ],
            ],
          }),
        "Cubic speed integration overflow",
      ),
      "nonfinite integrated result from finite coefficients",
    );
  });

  test("bounds projection along a direction and admits only nonempty vertices", (): void => {
    const geometry = AutoMovieEngineGeometry;

    const a = [{ x: 0, y: 0, z: 0 }];
    const b = [{ x: 2, y: 0, z: 0 }];
    const direction = { x: 1, y: 0, z: 0 };
    const bound = geometry.boundProjectionSeparation(a, b, direction);
    assert(bound > 1.99 && bound <= 2, "conservative two-metre separation");
    assert.deepStrictEqual(
      [
        geometry.boundProjectionSeparation(a, a, direction),
        geometry.boundProjectionSeparation(a, b, { x: -0, y: 0, z: 0 }),
      ],
      [0, 0],
      "touching and zero-direction sentinels",
    );
    assert(
      throwsError(
        () => geometry.boundProjectionSeparation([], b, { x: 0, y: 0, z: 0 }),
        "nonempty vertices",
      ),
      "an empty run refuses before inactive directions",
    );
  });

  test("distinguishes open and closed winding and admits distant finite points", (): void => {
    const geometry = AutoMovieEngineGeometry;

    const positions: number[] = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
    const tetraIndices: number[] = [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3];
    const triangle: IAutoMovieMesh = {
      positions: positions.slice(0, 9),
      indices: [0, 1, 2],
      normals: null,
      uvs: null,
      skin: null,
    };
    const tetra: IAutoMovieMesh = {
      ...triangle,
      positions,
      indices: tetraIndices,
    };
    const open = geometry.createMeshWindingQuery(triangle);
    const near = open([0.2, 0.2, 1]);
    assert(
      near.winding < 0 && near.winding > -0.5 && !near.inside && !near.surface,
      "oriented open triangle",
    );
    const inside = geometry.createMeshWindingQuery(tetra)([0.1, 0.1, 0.1]);
    assert(
      Math.abs(inside.winding - 1) < 1e-15 && inside.inside && !inside.surface,
      "closed tetrahedron winds once",
    );
    assert.deepStrictEqual(
      open([0.2, 0.2, 1e200]),
      {
      winding: 0,
      surface: false,
      inside: false,
    },
      "representable far point",
    );
    assert(
      throwsError(() => open([0.2, 0.2]), "require XYZ coordinates"),
      "missing query coordinate",
    );
  });

  test("measures the concave edge in typed triangle buffers and refuses invalid reaches and indices", (): void => {
    const geometry = AutoMovieEngineGeometry;

    const positions: number[] = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];

    const feature = {
      positions: new Float32Array(positions),
      indices: new Uint16Array([0, 1, 2, 1, 0, 3]),
      reach: 0.1,
    };
    const measured = geometry.measureFeatureEdges(feature);
    assert.deepStrictEqual(
      measured,
      {
      edges: [
        { a: { x: 0, y: 0, z: 0 }, b: { x: 1, y: 0, z: 0 }, convex: false },
      ],
      triangles: [[0], [0]],
      reach: 0.1,
    },
      "one concave shared edge from typed indices",
    );
    for (const reach of [0, -1])
      assert(
        throwsError(
          () => geometry.measureFeatureEdges({ ...feature, reach }),
          "reach must be above zero",
        ),
        "nonpositive feature reach",
      );
    assert(
      throwsError(
        () => geometry.measureFeatureEdges({ ...feature, indices: [0, 1, 2, 3] }),
        "complete triples",
      ),
      "incomplete feature rows",
    );
    assert(
      throwsError(
        () => geometry.measureFeatureEdges({ ...feature, indices: [4, 1, 2] }),
        "index out of range",
      ),
      "out-of-range feature vertex address",
    );
  });

  test("selects a face at large safe vertex ordinals and refuses negative indices", (): void => {
    const geometry = AutoMovieEngineGeometry;

    const highest = Number.MAX_SAFE_INTEGER;
    const boundary = [highest - 2, highest - 1, highest];
    assert.deepStrictEqual(
      [
        geometry.selectTriangleRegion({ indices: boundary, boundary }).value,
        geometry.selectTriangleRegion({
          indices: [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3],
          boundary: [0, 2, 1],
        }).value,
      ],
      [[0], [0]],
      "admitted open surface identities and closed boundary",
    );
    const badIndices = geometry.selectTriangleRegion({
      indices: [-1, 1, 2],
      boundary: [0, 1, 2],
    });
    assert.ok(!badIndices.success);
    assert.equal(badIndices.value, null);
    assert.equal(badIndices.errors[0]?.path, "$input.indices");
    assert.match(badIndices.errors[0]!.reason, /nonnegative indices/);
    const badBoundary = geometry.selectTriangleRegion({
      indices: [0, 1, 2],
      boundary: [0, 1, -1],
    });
    assert.ok(!badBoundary.success);
    assert.equal(badBoundary.value, null);
    assert.equal(badBoundary.errors[0]?.path, "$input.boundary");
    assert.match(badBoundary.errors[0]!.reason, /nonnegative indices/);
  });
});
