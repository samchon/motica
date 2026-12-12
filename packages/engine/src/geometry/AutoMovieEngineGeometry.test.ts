import { throwsError } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieBicubicAtlasGeometry,
  IAutoMovieCreateEllipticLoftAtlas,
  IAutoMovieEllipticLoft,
  IAutoMovieMeasureFeatureEdges,
  IAutoMovieMesh,
  IAutoMovieMeshQueryHierarchy,
  IAutoMoviePrimitiveShape,
  IAutoMovieTessellation,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineGeometry,
  AutoMovieEngineMath,
  AutoMovieEngineShapeValidation,
} from "../index";
import {
  createBicubicPlaneRecipe,
} from "../internal/test/engine/createBicubicPlaneRecipe";
import { createPhysicalMesh } from "../internal/test/engine/createPhysicalMesh";

/**
 * The first triangle of an indexed mesh that contains a point lying on its
 * surface, found by the point's distance to each triangle's plane (within 1e-12
 * m) and its barycentric coordinates (within 1e-12); throws when no triangle
 * holds it. Zero-area triangles are skipped, and a point on a shared side
 * returns the earlier triangle. Plane distance and barycentric containment are
 * computed from the positions alone, independent of the measured lists.
 */
function surfaceTriangleOf(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  point: IAutoMovieVector3,
): number {
  function p(v: number): [number, number, number] {
    return [positions[3 * v]!, positions[3 * v + 1]!, positions[3 * v + 2]!];
  }
  for (let t: number = 0; t < indices.length / 3; ++t) {
    const a: [number, number, number] = p(indices[3 * t]!);
    const b: [number, number, number] = p(indices[3 * t + 1]!);
    const c: [number, number, number] = p(indices[3 * t + 2]!);
    const ab: number[] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac: number[] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const ap: number[] = [point.x - a[0], point.y - a[1], point.z - a[2]];
    const n: number[] = [
      ab[1]! * ac[2]! - ab[2]! * ac[1]!,
      ab[2]! * ac[0]! - ab[0]! * ac[2]!,
      ab[0]! * ac[1]! - ab[1]! * ac[0]!,
    ];
    const nn: number = n[0]! ** 2 + n[1]! ** 2 + n[2]! ** 2;
    if (nn === 0) continue;
    const off: number =
      (ap[0]! * n[0]! + ap[1]! * n[1]! + ap[2]! * n[2]!) / Math.sqrt(nn);
    if (Math.abs(off) > 1e-12) continue;
    function area(u: number[], v: number[]): number {
      return (
        ((u[1]! * v[2]! - u[2]! * v[1]!) * n[0]! +
          (u[2]! * v[0]! - u[0]! * v[2]!) * n[1]! +
          (u[0]! * v[1]! - u[1]! * v[0]!) * n[2]!) /
        nn
      );
    }
    const beta: number = area(ap, ac);
    const gamma: number = area(ab, ap);
    if (beta >= -1e-12 && gamma >= -1e-12 && beta + gamma <= 1 + 1e-12)
      return t;
  }
  throw new Error("point lies on no triangle");
}

function ellipticAtlasValue(
  input: IAutoMovieCreateEllipticLoftAtlas.IInput,
): IAutoMovieCreateEllipticLoftAtlas.IResult {
  const result = AutoMovieEngineGeometry.createEllipticLoftAtlas(input);
  assert.ok(result.success);
  return result.value;
}

function ellipticAtlasRefused(
  input: IAutoMovieCreateEllipticLoftAtlas.IInput,
  reason: string = "",
): boolean {
  const result = AutoMovieEngineGeometry.createEllipticLoftAtlas(input);
  return !result.success &&
    result.value === null &&
    result.errors.some((finding) => finding.reason.includes(reason));
}

describe("AutoMovieEngineGeometry", (): void => {
  test("elliptic generation publishes representable metre coefficients at the exact stations", (): void => {
    const engine = AutoMovieEngineGeometry;
    const span: IAutoMovieCreateEllipticLoftAtlas.IInput["loft"]["spans"][number] =
      {
        interval: { lowerY: 0, upperY: 1 },
        radiusX: [1, 1, 1, 1],
        radiusZ: [0.5, 0.5, 0.5, 0.5],
        centreX: [0, 0, 0, 0],
        centreZ: [0, 0, 0, 0],
      };
    const loft: IAutoMovieCreateEllipticLoftAtlas.IInput = {
      loft: { spans: [span] },
      topologyDomain: "independent-admission",
      tolerance: 0.01,
      maxCells: 1,
      maxVertices: 1,
    };
    const generated = ellipticAtlasValue(loft);
    function rows(result: IAutoMovieCreateEllipticLoftAtlas.IResult): number[] {
      return [0, 12, 24, 36].map((index) => result.geometry.controls[index]!.y);
    }
    assert.deepEqual(rows(generated), [0, 1 / 3, 2 / 3, 1], "basic stations");
    assert.deepEqual(
      [generated.geometry.maxVertices, generated.arcDeviationBound],
      [1, 0.000273],
      "producer-only budget and unit radius",
    );
    function generateBetween(lowerY: number, upperY: number) {
      return ellipticAtlasValue({
        ...loft,
        loft: { spans: [{ ...span, interval: { lowerY, upperY } }] },
      });
    }
    const large: number = 1e308;
    const [first, left, right, last] = rows(generateBetween(-large, large));
    assert.deepEqual([first, last], [-large, large], "large authored endpoints");
    assert.equal(
      Math.abs(left! / large + 1 / 3) < 1e-15 &&
        Math.abs(right! / large - 1 / 3) < 1e-15,
      true,
      "bounded convex intermediate rows",
    );
    assert.deepEqual(
      rows(generateBetween(-1e16, 1))[3],
      1,
      "exact endpoint survives cancellation",
    );
    const tiny: number = Number.MIN_VALUE;
    assert.deepEqual(
      ellipticAtlasValue({
        ...loft,
        loft: {
          spans: [
            {
              ...span,
              radiusX: [tiny, tiny, tiny, tiny],
              radiusZ: [tiny, tiny, tiny, tiny],
            },
          ],
        },
      }).arcDeviationBound,
      tiny,
      "positive deviation bound survives underflow",
    );
    for (const override of [
      { tolerance: 0 },
      { maxCells: 0 },
      { maxVertices: 0 },
    ])
      assert.equal(
        ellipticAtlasRefused(
          { ...loft, ...override },
          "positive atlas budgets",
        ),
        true,
        "producer policy refusal",
      );
    const invalidSpans: [typeof span, string][] = [
      [{ ...span, interval: { lowerY: 1, upperY: 0 } }, "must be increasing"],
      [{ ...span, radiusX: [1, 0, 1, 1] }, "need positive controls"],
      [
        {
          ...span,
          centreX: [large, large, large, large],
          radiusX: [large, large, large, large],
        },
        "not representable in model metres",
      ],
    ];
    for (const [bad, message] of invalidSpans)
      assert.equal(
        ellipticAtlasRefused(
          { ...loft, loft: { spans: [bad] } },
          message,
        ),
        true,
        "producer coefficient refusal",
      );

    const ids = Array.from({ length: 16 }, (_, index) => index);
    const plane = ids.map((id) => ({ x: id % 4, y: 0, z: Math.floor(id / 4) }));
    const atlas: IAutoMovieBicubicAtlasGeometry = {
      type: "bicubic-atlas",
      topologyDomain: loft.topologyDomain,
      controls: [...plane, ...plane],
      patches: [
        { id: "first", controlIds: ids },
        { id: "independent", controlIds: ids.map((id) => id + 16) },
      ],
      tolerance: 0.01,
      maxCells: 64,
      maxVertices: 1000,
    };
    assert.deepEqual(
      engine.admitBicubicAtlas(atlas).value?.patches,
      [0, 1],
      "ordinary model ordinals",
    );
    assert.equal(
      engine.realizeBicubicAtlas64({ ...atlas, tolerance: tiny }).value?.complete,
      true,
      "subnormal positive model tolerance",
    );
    const starved = engine.realizeBicubicAtlas64({
      ...atlas,
      maxCells: 1,
      maxVertices: 3,
    });
    assert.ok(!starved.success && starved.value !== null);
    assert.deepEqual(
      [starved.value.complete, starved.value.mesh.indices!.length],
      [false, 3],
      "small model budget is an incomplete result",
    );
    for (const override of [
      { tolerance: 0 },
      { tolerance: 1e307 },
      { maxCells: 0 },
      { maxVertices: 2 },
    ]) {
      const rejected = engine.admitBicubicAtlas({ ...atlas, ...override });
      assert.ok(!rejected.success);
      assert.equal(rejected.value, null);
      assert.match(rejected.errors[0]!.reason, /cell and vertex budgets/);
    }

    const bound: IAutoMovieBicubicAtlasGeometry = {
      ...atlas,
      boundaryAuthorities: [{ id: "edge", controlIds: [0, 1, 2, 3] }],
      boundaryBindings: [
        {
          patch: "first",
          side: 0,
          authority: "edge",
          start: 0,
          end: 1,
          normalFan: "face",
        },
      ],
    };
    const refusals: readonly [IAutoMovieBicubicAtlasGeometry, string][] = [
      [
        {
          ...atlas,
          controls: [{ x: 1e307, y: 0, z: 0 }, ...atlas.controls.slice(1)],
        },
        "controls[0]",
      ],
      [
        {
          ...atlas,
          patches: [
            { id: "first", controlIds: [32, ...ids.slice(1)] },
            atlas.patches[1]!,
          ],
        },
        "patches[0]",
      ],
      [
        {
          ...bound,
          boundaryAuthorities: [{ id: "edge", controlIds: [32, 1, 2, 3] }],
        },
        "invalid canonical boundary authority",
      ],
      [
        {
          ...bound,
          boundaryBindings: [{ ...bound.boundaryBindings![0]!, start: 2 }],
        },
        "invalid canonical boundary binding first:0",
      ],
    ];
    for (const [recipe, diagnostic] of refusals) {
      const admitted = engine.admitBicubicAtlas(recipe);
      assert.ok(!admitted.success && admitted.value !== null);
      assert.deepEqual(
        [admitted.value.patches, admitted.value.controls],
        [[1], ids.map((id) => id + 16)],
        "independent original chart and coefficient ordinals",
      );
      assert.equal(
        admitted.errors.some(({ reason }) => reason.includes(diagnostic)),
        true,
        "localized diagnostic",
      );
      const realized = engine.realizeBicubicAtlas64(recipe);
      assert.ok(!realized.success && realized.value !== null);
      assert.deepEqual(
        [
          realized.value.complete,
          realized.value.primitiveRanges.map((range) => range.patch),
          realized.value.mesh.indices!.length,
        ],
        [false, ["independent"], 6],
        "independent patch stays displayable",
      );
    }
    const untrustedFit = engine.admitBicubicAtlas({
      ...atlas,
      sourceFit: {
        maximumResidual: -1,
        qualified: true,
        diagnostics: [],
        unqualifiedPatches: [],
      },
    });
    assert.ok(untrustedFit.success);
    assert.deepEqual(
      untrustedFit.value.patches,
      [0, 1],
      "source-fit metadata leaves structural charts",
    );
    assert.equal(
      untrustedFit.warnings?.some(({ reason }) =>
        reason.includes("Malformed source-fit"),
      ),
      true,
      "negative fit residual diagnostic",
    );
  });

  test("carries vertex colour by vertex slot through placement, merging and deformation", (): void => {
    const rgb: number[] = [1, 0, 0.5, 0.25, 1, 0, 0, 0.5, 1];
    const coloured: IAutoMovieMesh = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
      uvs: null,
      indices: [0, 1, 2],
      skin: null,
      colors: rgb.slice(),
    };
    const bare: IAutoMovieMesh = { ...coloured, colors: undefined };

    // A mirror reverses the winding but leaves every vertex slot in place.
    const placed: IAutoMovieMesh = AutoMovieEngineGeometry.transformMesh(coloured, { scale: { x: -2, y: 3, z: 1 } });
    assert.deepEqual(placed.colors, rgb);
    assert.notEqual(placed.colors, coloured.colors);
    assert.deepEqual(placed.indices, [0, 2, 1]);
    assert.equal(AutoMovieEngineGeometry.transformMesh(bare, {}).colors, undefined);

    // Bare members beside a coloured one are white; with no coloured member there are no colours.
    const white: number[] = new Array<number>(9).fill(1);
    assert.deepEqual(
      AutoMovieEngineGeometry.mergeMeshes([bare, coloured, { ...bare, indices: null }]).colors,
      [...white, ...rgb, ...white],
    );
    assert.deepEqual(AutoMovieEngineGeometry.mergeMeshes([coloured, coloured]).colors, [...rgb, ...rgb]);
    assert.equal(AutoMovieEngineGeometry.mergeMeshes([]).colors, undefined);
    assert.equal(AutoMovieEngineGeometry.mergeMeshes([bare]).colors, undefined);

    // Displacement moves geometry only.
    const deformed: IAutoMovieMesh = AutoMovieEngineGeometry.createMeshDeformer([
      {
        center: { x: 0, y: 0, z: 0 },
        radius: { x: 2, y: 2, z: 2 },
        displacement: { x: 0, y: 0, z: 0.1 },
        stretch: { x: 0, y: 0, z: 0 },
      },
    ])(coloured);
    assert.ok(deformed.positions[2]! > 0);
    assert.deepEqual(deformed.colors, rgb);
  });

  test("extrudes a convex profile into its closed centred prism and refuses other profiles", (): void => {
    const square = [
      { x: -1, y: -1 },
      { x: 1, y: -1 },
      { x: 1, y: 1 },
      { x: -1, y: 1 },
    ];
    const prism: IAutoMovieMesh = AutoMovieEngineGeometry.extrudeProfile({ profile: square, depth: 0.5 });
    const z: number[] = prism.positions.filter((_: number, i: number): boolean => i % 3 === 2);
    // Two end quads and four side quads on eight corners.
    assert.deepEqual([prism.positions.length, prism.indices!.length], [8 * 3, 12 * 3]);
    assert.deepEqual([Math.min(...z), Math.max(...z)], [-0.25, 0.25]);
    const topology = AutoMovieEngineGeometry.inspectMeshTopology(prism);
    // 2 m by 2 m by 0.5 m.
    assert.ok(topology.watertight && Math.abs(topology.volume - 2) <= 1e-12);
    assert.deepEqual(AutoMovieEngineGeometry.extrudeProfile({ profile: square, depth: 0.5 }), prism);
    // The same corners in bow-tie order have the same hull.
    const bowTie = [square[0]!, square[2]!, square[1]!, square[3]!];
    assert.deepEqual(AutoMovieEngineGeometry.extrudeProfile({ profile: bowTie, depth: 0.5 }), prism);
    const box = AutoMovieEngineGeometry.tessellate({ type: "box", width: 2, height: 2, depth: 0.2 });
    assert.deepEqual([box.positions.length, box.indices.length], [24 * 3, 12 * 3]);

    for (const depth of [-Infinity, -1, 0])
      assert.throws(() => AutoMovieEngineGeometry.extrudeProfile({ profile: square, depth }), /extrusion depth must be > 0/);
    const line = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];
    assert.throws(() => AutoMovieEngineGeometry.extrudeProfile({ profile: line, depth: 1 }), /three non-collinear points/);
    const concave = [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 3, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 3 },
      { x: 0, y: 3 },
    ];
    for (const profile of [[...square, { x: 0, y: 0 }], concave])
      assert.throws(() => AutoMovieEngineGeometry.extrudeProfile({ profile, depth: 1 }), /convex and contain no interior points/);
  });

  test("emits metric UVs from a polyhedron face and a revolution and none from extrusions, walls and boxes", (): void => {
    const face: IAutoMovieMesh = AutoMovieEngineGeometry.buildPolyhedron([
      [
        { x: 0, y: 0, z: 0 },
        { x: 3, y: 0, z: 0 },
        { x: 3, y: 2, z: 0 },
        { x: 0, y: 2, z: 0 },
      ],
    ]);
    const turned: IAutoMovieMesh = AutoMovieEngineGeometry.revolveProfile({
      profile: [
        { x: 3, y: 0 },
        { x: 3, y: 1 },
      ],
      segments: 8,
    });
    // The face is 3 m long and the ring of radius 3 m runs 6 pi m around.
    for (const [mesh, span] of [
      [face, 3],
      [turned, 6 * Math.PI],
    ] as const) {
      assert.equal(mesh.uvs!.length, (mesh.positions.length / 3) * 2);
      const u: number[] = mesh.uvs!.filter((_: number, i: number): boolean => i % 2 === 0);
      assert.ok(Math.abs(Math.max(...u) - span) <= 1e-9);
    }
    const square = [
      { x: -0.5, y: -0.5 },
      { x: 0.5, y: -0.5 },
      { x: 0.5, y: 0.5 },
      { x: -0.5, y: 0.5 },
    ];
    const wall = AutoMovieEngineGeometry.buildWall({ width: 1, height: 1, depth: 0.1, openings: [] });
    assert.ok(wall.success);
    assert.deepEqual(
      [
        AutoMovieEngineGeometry.extrudeProfile({ profile: square, depth: 1 }).uvs,
        wall.value.uvs,
        AutoMovieEngineGeometry.tessellateToMesh({ type: "box", width: 1, height: 1, depth: 1 }).uvs,
      ],
      [null, null, null],
    );
  });

  test("measures the one reflex crease of an L prism and the distance to the nearest crease of each kind", (): void => {
    const profile: [number, number][] = [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2], [0, 1]];
    const positions: number[] = [];
    const indices: number[] = [];
    const quad = (...corners: number[][]): void => {
      const base: number = positions.length / 3;
      positions.push(...corners.flat());
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    // Side quad i is triangles 2 i (below its diagonal) and 2 i + 1 (above it).
    profile.forEach(([x0, y0]: [number, number], i: number): void => {
      const [x1, y1]: [number, number] = profile[(i + 1) % profile.length]!;
      quad([x0, y0, 0], [x1, y1, 0], [x1, y1, 1], [x0, y0, 1]);
    });
    for (const [x, y] of [[0, 0], [1, 0], [0, 1]] satisfies [number, number][]) {
      quad([x, y, 1], [x + 1, y, 1], [x + 1, y + 1, 1], [x, y + 1, 1]);
      quad([x, y, 0], [x, y + 1, 0], [x + 1, y + 1, 0], [x + 1, y, 0]);
    }
    const measured = AutoMovieEngineGeometry.measureFeatureEdges({ positions, indices, reach: 0.05 });
    const concave = measured.edges.filter((edge): boolean => !edge.convex);
    // Eight rims at each end, five outer vertical corners and the reflex one at (1, 1).
    assert.deepEqual([measured.edges.length, concave.length], [22, 1]);
    assert.ok([concave[0]!.a, concave[0]!.b].every((p): boolean => p.x === 1 && p.y === 1));

    // (1, 1.01, 0.5) lies above the diagonal of side 4 and (2, 0.5, 0.98) above that of side 2.
    const inner = AutoMovieEngineGeometry.featureEdgeDistance({ edges: measured, triangle: 9, point: { x: 1, y: 1.01, z: 0.5 } });
    assert.ok(Math.abs(inner.concave - 0.01) <= 1e-9);
    const outer = AutoMovieEngineGeometry.featureEdgeDistance({ edges: measured, triangle: 5, point: { x: 2, y: 0.5, z: 0.98 } });
    assert.ok(Math.abs(outer.convex - 0.02) <= 1e-9);
    // No reflex crease lies within reach of the outer face.
    assert.equal(outer.concave, 0.05);
    assert.throws(() =>
      AutoMovieEngineGeometry.featureEdgeDistance({ edges: measured, triangle: indices.length, point: { x: 0, y: 0, z: 0 } }),
    );
  });

});

type Input = Parameters<
  typeof AutoMovieEngineGeometry.createEllipticLoftAtlas
>[0];

type Edge = IAutoMovieMeasureFeatureEdges.IEdge;

interface IBox extends IAutoMovieMeshQueryHierarchy.IEntry {
  id: number;
}

describe("AutoMovieEngineGeometry.createEllipticLoftAtlas", (): void => {
  /**
   * `createEllipticLoftAtlas` turns cubic ellipse profiles into an open bicubic
   * atlas whose patches share their boundary controls, outward facing.
   *
   * Fixture: two 0.05 m spans of the constant ellipse of half axes 0.02 (x) and
   * 0.01 (z), analytic-cylinder domain, tolerance 1e-4. The cubic quarter arc
   * departs from the circle by at most 0.000273 of its radius.
   *
   * Scenarios:
   *
   * 1. Four patches per span; each quarter's last control column is the next
   *    quarter's first, and each first span's last row the second's first.
   * 2. The arc deviation bound is 0.000273 x 0.02.
   * 3. Realized, the mesh completes and qualifies; every vertex lies on the ellipse
   *    within that bound, between y 0 and 0.1 (no cap), its normal outward.
   * 4. The second span's x radius rising (0.02, 0.025, 0.025, 0.03) creases the seam
   *    at y = 0.05: at (0.02, 0.05, 0) both normal limits appear (y components 0
   *    and below -0.1).
   * 5. A zero radius control, a gap between spans, a reversed interval, unequal z
   *    radii at the seam and a zero vertex budget are refused; one cell of budget
   *    realizes incomplete.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names angular and axial coefficient sharing, ellipse fit and normals, crease limits and incomplete work or refused recipes.
   * @evidence contracts/development/testing.md#behavioral-verification Creates and realizes the two-span atlas, examining control IDs, retained metre vertices, crease normals, malformed spans and exhausted work.
   * @evidence contracts/development/testing.md#independent-expectations Four quarter arcs cover every span. The independent cubic circle-arc bound scaled by 0.02 constrains radial error. A changed x-radius slope at the shared layer gives two normal limits.
   */
  test("`createEllipticLoftAtlas` turns cubic ellipse profiles into an open bicubic atlas whose patches share their boundary controls, outward facing", (): void => {
    function make(): Input {
      return {
        loft: {
          spans: [0, 1].map(
            (i: number): IAutoMovieEllipticLoft["spans"][number] => ({
              interval: { lowerY: i * 0.05, upperY: (i + 1) * 0.05 },
              radiusX: [0.02, 0.02, 0.02, 0.02],
              radiusZ: [0.01, 0.01, 0.01, 0.01],
              centreX: [0, 0, 0, 0],
              centreZ: [0, 0, 0, 0],
            }),
          ),
        },
        topologyDomain: "analytic-cylinder",
        tolerance: 0.0001,
        maxCells: 20_000,
        maxVertices: 30_000,
      };
    }
    const result = ellipticAtlasValue(make());
    const patches = result.geometry.patches;

    // 1.
    assert.equal(patches.length, 8, "patches");
    for (let span: number = 0; span < 2; span++)
      for (let q: number = 0; q < 4; q++)
        for (let row: number = 0; row < 4; row++)
          assert.deepEqual(patches[4 * span + q]!.controlIds[4 * row + 3], patches[4 * span + ((q + 1) % 4)]!.controlIds[4 * row], `angular ${span}/${q}/${row}`);
    for (let q: number = 0; q < 4; q++)
      for (let column: number = 0; column < 4; column++)
        assert.deepEqual(patches[q]!.controlIds[12 + column], patches[4 + q]!.controlIds[column], `axial ${q}/${column}`);

    // 2.
    assert.ok(Math.abs(result.arcDeviationBound - 0.000273 * 0.02) <= 1e-15, "arc bound");

    // 3.
    const actualOutcome: ReturnType<
      typeof AutoMovieEngineGeometry.realizeBicubicAtlas64
    > = AutoMovieEngineGeometry.realizeBicubicAtlas64(result.geometry);
    assert.ok(actualOutcome.success);
    const actual = actualOutcome.value;
    assert.ok(actual.complete &&
        actual.approximationQualified &&
        actual.mesh.positions.length > 0, "complete");
    const p: number[] = actual.mesh.positions;
    const n: number[] = actual.mesh.normals ?? [];
    assert.deepEqual(n.length, p.length, "normals");
    for (let i: number = 0; i < p.length; i += 3) {
      assert.ok(Math.abs(Math.hypot(p[i]! / 0.02, p[i + 2]! / 0.01) - 1) <=
          0.000273 + 1e-12, `on the ellipse ${i}`);
      assert.ok(p[i + 1]! >= -1e-14 && p[i + 1]! <= 0.1 + 1e-14, `no cap ${i}`);
      assert.ok(p[i]! * n[i]! + p[i + 2]! * n[i + 2]! > 0, `outward ${i}`);
    }

    // 4.
    const crease: Input = make();
    crease.loft.spans[1]!.radiusX = [0.02, 0.025, 0.025, 0.03];
    const joinedOutcome: ReturnType<
      typeof AutoMovieEngineGeometry.realizeBicubicAtlas64
    > = AutoMovieEngineGeometry.realizeBicubicAtlas64(
      ellipticAtlasValue(crease).geometry,
    );
    assert.ok(joinedOutcome.success);
    const joined = joinedOutcome.value;
    const jp: number[] = joined.mesh.positions;
    const limits: number[] = [];
    for (let i: number = 0; i < jp.length; i += 3)
      if (
        Math.abs(jp[i]! - 0.02) <= 1e-12 &&
        Math.abs(jp[i + 1]! - 0.05) <= 1e-12 &&
        Math.abs(jp[i + 2]!) <= 1e-12
      )
        limits.push(joined.mesh.normals![i + 1]!);
    assert.ok(limits.some((y: number): boolean => Math.abs(y) < 1e-12) &&
        limits.some((y: number): boolean => y < -0.1), "both limits");

    // 5.
    const variants: [string, (input: Input) => void][] = [
      ["zero radius", (i) => void (i.loft.spans[0]!.radiusX[1] = 0)],
      ["gap", (i) => void (i.loft.spans[1]!.interval.lowerY += 0.001)],
      [
        "reversed",
        (i) => {
          const span: IAutoMovieEllipticLoft["spans"][number] = i.loft.spans[0]!;
          span.interval = {
            lowerY: span.interval.upperY,
            upperY: span.interval.lowerY,
          };
        },
      ],
      ["unequal seam", (i) => void (i.loft.spans[1]!.radiusZ[0] += 0.001)],
      ["zero budget", (i) => void (i.maxVertices = 0)],
    ];
    for (const [label, edit] of variants) {
      const input: Input = make();
      edit(input);
      assert.ok(ellipticAtlasRefused(input), label);
    }
    const starved = AutoMovieEngineGeometry.realizeBicubicAtlas64({
        ...result.geometry,
        maxCells: 1,
      });
    assert.ok(!starved.success, "one cell");
    // The 20 mm quarter's first second difference exceeds the 0.1 mm
    // tolerance after the Taylor weight, so it cannot use the sole root cell.
    assert.equal(starved.value, null, "one cell");
    assert.ok(starved.errors.some(({ reason }) => reason.includes("resource-unprocessed")));
  });
});

describe("AutoMovieEngineGeometry.measureFeatureEdges", (): void => {
  /**
   * `measureFeatureEdges` finds a welded mesh's sharp bends (30 degrees or more),
   * independent of how finely flat faces are tessellated; the convex distance
   * (`featureEdgeDistance`) follows them.
   *
   * Fixtures: the unit box from `tessellate` (24 vertices, every corner split by
   * face); the same box with every face an 8 x 8 grid of quads; a 16-segment
   * cylinder of radius 0.3 and height 1 (side facets 22.5 degrees apart); reach
   * 0.05 m.
   *
   * Scenarios:
   *
   * 1. The box has exactly 12 convex edges, each 1 m along one axis: no face
   *    diagonal is one. Its +Y face centre has no convex edge within reach
   *    (0.05); a point 0.005 m from the middle of the +Y/+X edge reads 0.005.
   * 2. The cylinder has only its 32 rim segments, convex, at |y| = 0.5.
   * 3. Measuring twice gives the same output; reach 0 throws.
   * 4. The grid box's pieces all lie on the 12 edges, convex, totalling 1 m each; at
   *    1000 fixed surface points its convex distance equals the plain box's
   *    within 1e-9, including (0.495, 0.5, -0.002) in a triangle touching the
   *    edge at one vertex only (0.005).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names welded sharp-edge classification across tessellations, rim edges, reach and reproducibility.
   * @evidence contracts/development/testing.md#behavioral-verification Measures independently generated coarse and gridded boxes and a cylinder, then compares distances on fixed faces and edge probes.
   * @evidence contracts/development/testing.md#independent-expectations Box faces have twelve unit sharp edges and flat diagonals. The cylinder's 22.5-degree wall bends lie below 30 degrees. Its two rings supply 32 qualifying side-to-cap edges.
   */
  test("`measureFeatureEdges` finds a welded mesh's sharp bends (30 degrees or more), independent of how finely flat faces are tessellated", (): void => {
    function close(a: number, b: number, e: number): boolean {
      return Math.abs(a - b) <= e;
    }
    function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
      return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    }
    function measure(
      mesh: { positions: number[]; indices: number[] },
      reach: number = 0.05,
    ) {
      return AutoMovieEngineGeometry.measureFeatureEdges({
        positions: mesh.positions,
        indices: mesh.indices,
        reach,
      });
    }
    function convex(
      mesh: { positions: number[]; indices: number[] },
      edges: IAutoMovieMeasureFeatureEdges.IResult,
      point: IAutoMovieVector3,
    ): number {
      return AutoMovieEngineGeometry.featureEdgeDistance({
        edges,
        triangle: surfaceTriangleOf(mesh.positions, mesh.indices, point),
        point,
      }).convex;
    }
    const box: IAutoMovieTessellation = AutoMovieEngineGeometry.tessellate({
      type: "box",
      width: 1,
      height: 1,
      depth: 1,
    });
    const measured: IAutoMovieMeasureFeatureEdges.IResult = measure(box);

    // 1.
    assert.equal(measured.edges.length, 12, "box edges");
    assert.ok(measured.edges.every((e: Edge): boolean => {
        const d: number[] = [
          Math.abs(e.b.x - e.a.x),
          Math.abs(e.b.y - e.a.y),
          Math.abs(e.b.z - e.a.z),
        ];
        return (
          e.convex &&
          close(d[0]! + d[1]! + d[2]!, 1, 1e-12) &&
          d.filter((v: number) => v > 1e-12).length === 1
        );
      }), "axis-parallel unit edges");
    assert.ok(close(convex(box, measured, { x: 0, y: 0.5, z: 0 }), 0.05, 1e-9), "face centre");
    assert.ok(close(convex(box, measured, { x: 0.495, y: 0.5, z: 0 }), 0.005, 1e-9), "near the edge");

    // 2.
    const rims: IAutoMovieMeasureFeatureEdges.IResult = measure(
      AutoMovieEngineGeometry.tessellate({
        type: "cylinder",
        radius: 0.3,
        height: 1,
      }),
    );
    assert.equal(rims.edges.length, 32, "rim count");
    assert.ok(rims.edges.every(
        (e: Edge): boolean =>
          e.convex &&
          close(Math.abs(e.a.y), 0.5, 1e-12) &&
          close(e.a.y, e.b.y, 1e-12),
      ), "rims only");

    // 3.
    assert.deepEqual(measure(box), measured, "repeatable");
    assert.ok(throwsError((): unknown => measure(box, 0)), "zero reach");

    // 4.
    const grid: { positions: number[]; indices: number[] } = {
      positions: [],
      indices: [],
    };
    const n: number = 8;
    for (const [axis, sign, u, v] of [
      [0, 1, 1, 2],
      [0, -1, 2, 1],
      [1, 1, 2, 0],
      [1, -1, 0, 2],
      [2, 1, 0, 1],
      [2, -1, 1, 0],
    ] satisfies [number, number, number, number][]) {
      const base: number = grid.positions.length / 3;
      for (let j: number = 0; j <= n; ++j)
        for (let i: number = 0; i <= n; ++i) {
          const p: number[] = [0, 0, 0];
          p[axis] = sign * 0.5;
          p[u] = -0.5 + i / n;
          p[v] = -0.5 + j / n;
          grid.positions.push(...p);
        }
      for (let j: number = 0; j < n; ++j)
        for (let i: number = 0; i < n; ++i) {
          const a: number = base + j * (n + 1) + i;
          grid.indices.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1);
        }
    }
    const pieces: IAutoMovieMeasureFeatureEdges.IResult = measure(grid);
    function on(p: IAutoMovieVector3, e: Edge): boolean {
      return close(
        distance(e.a, p) + distance(p, e.b),
        distance(e.a, e.b),
        1e-12,
      );
    }
    const totals: number[] = measured.edges.map((): number => 0);
    assert.ok(pieces.edges.every((piece: Edge): boolean => {
        const host: number = measured.edges.findIndex(
          (e: Edge): boolean => on(piece.a, e) && on(piece.b, e),
        );
        if (host < 0 || !piece.convex) return false;
        totals[host]! += distance(piece.a, piece.b);
        return true;
      }), "pieces on the edges");
    assert.ok(totals.every((t: number): boolean => close(t, 1, 1e-12)), "1 m each");
    function surface(k: number): IAutoMovieVector3 {
      const face: number = k % 6;
      const s: number = ((k * 0.6180339887) % 1) - 0.5;
      const t: number = ((k * 0.7548776662) % 1) - 0.5;
      const side: number = face % 2 === 0 ? 0.5 : -0.5;
      const axis: number = Math.floor(face / 2);
      return axis === 0
        ? { x: side, y: s, z: t }
        : axis === 1
          ? { x: s, y: side, z: t }
          : { x: s, y: t, z: side };
    }
    assert.ok(Array.from({ length: 1000 }, (_: unknown, k: number) => surface(k)).every(
        (p: IAutoMovieVector3): boolean =>
          close(convex(box, measured, p), convex(grid, pieces, p), 1e-9),
      ), "equal distances");
    const point: IAutoMovieVector3 = { x: 0.495, y: 0.5, z: -0.002 };
    const triangle: number = surfaceTriangleOf(
      grid.positions,
      grid.indices,
      point,
    );
    const touching: number = [0, 1, 2].filter(
      (k: number): boolean =>
        grid.positions[3 * grid.indices[3 * triangle + k]!] === 0.5,
    ).length;
    assert.ok(touching === 1 && close(convex(grid, pieces, point), 0.005, 1e-9), "one-vertex triangle");
  });
});

describe("AutoMovieEngineGeometry.buildMeshQueryHierarchy", (): void => {
  /**
   * `buildMeshQueryHierarchy(entries)` splits boxes at the median of their
   * centres along the node's widest axis (x before y before z on ties, stable
   * among equal centres) down to leaves of at most 12, every node enclosing its
   * entries; `refitMeshQueryHierarchy(tree, replace)` keeps that partition with
   * replaced entries and recomputed boxes.
   *
   * Every tree is compared as its whole expected record (leaf `{ type, low, high,
   * triangles }`, branch `{ type, low, high, left, right }`) through its JSON
   * form, so the `type` discriminator is pinned with the topology.
   *
   * Fixture: box k spans [k - 2, k - 1] along one axis and [-2, -1] on the
   * others.
   *
   * Scenarios:
   *
   * 1. Up to 12 entries are one leaf of the entries with their exact extrema; none
   *    gives the +-Infinity sentinels; the leaf holds the caller's own array (a
   *    later push shows in it).
   * 2. Thirteen boxes given in descending order along x, y or z become a branch of
   *    the 6 lowest and the 7 highest, each leaf in ascending order.
   * 3. Thirteen boxes of one extent keep input order; boxes whose x and y widths tie
   *    split along x.
   * 4. Twenty-five boxes along z recurse two levels, every identity kept in order,
   *    the root spanning [-2, 23] in z.
   * 5. Refitting the 13-box tree with every box moved +10 in x keeps the partition
   *    with recomputed boxes, the root now [8, 21] in x, even when the branch
   *    also carries a stray `triangles` field that presence-based dispatch would
   *    read as a leaf.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names median partition, axis and centre ties, leaf size, enclosure and refit ownership.
   * @evidence contracts/development/testing.md#behavioral-verification Builds small slab hierarchies along each axis, compares whole topology records and refits moved boxes without repartitioning.
   * @evidence contracts/development/testing.md#independent-expectations Sorted centres fix the 6/7 split of 13 entries. A declared tie uses x before y. A translation by 10 changes the enclosing x interval from [−2, 11] to [8, 21].
   */
  test("`buildMeshQueryHierarchy(entries)` splits boxes at the median of their centres along the node's widest axis (x before y before z on ties, stable among equal centres) down to leaves of at most 12, every node enclosing its entries", (): void => {
    function box(id: number, axis: number): IBox {
      const low: number[] = [-2, -2, -2];
      const high: number[] = [-1, -1, -1];
      low[axis] = id - 2;
      high[axis] = id - 1;
      return {
        id,
        low,
        high,
        centre: low.map((v: number, a: number): number => (v + high[a]!) / 2),
      };
    }
    function count(n: number): number[] {
      return Array.from({ length: n }, (_: unknown, k: number): number => k);
    }
    function descending(n: number, axis: number): IBox[] {
      return count(n).map((k: number): IBox => box(n - 1 - k, axis));
    }
    function bounds(boxes: IBox[]) {
      return {
        low: [0, 1, 2].map((a: number): number =>
          Math.min(...boxes.map((b: IBox): number => b.low[a]!)),
        ),
        high: [0, 1, 2].map((a: number): number =>
          Math.max(...boxes.map((b: IBox): number => b.high[a]!)),
        ),
      };
    }
    function leaf(boxes: IBox[]) {
      return {
        type: "leaf",
        ...bounds(boxes),
        triangles: boxes,
      };
    }
    function branch(
      left: { low: number[]; high: number[] },
      right: { low: number[]; high: number[] },
    ) {
      return {
        type: "branch",
        low: left.low.map((v: number, a: number): number =>
          Math.min(v, right.low[a]!),
        ),
        high: left.high.map((v: number, a: number): number =>
          Math.max(v, right.high[a]!),
        ),
        left,
        right,
      };
    }
    function same(x: unknown, y: unknown): boolean {
      return JSON.stringify(x) === JSON.stringify(y);
    }
    function ids(tree: unknown): number[] {
      return [...JSON.stringify(tree).matchAll(/"id":(\d+)/g)].map((m) =>
        Number(m[1]),
      );
    }

    // 1.
    for (const n of [1, 12]) {
      const input: IBox[] = count(n).map((k: number): IBox => box(k, 0));
      assert.ok(same(
          AutoMovieEngineGeometry.buildMeshQueryHierarchy([...input]),
          leaf(input),
        ), `${n} leaf`);
    }
    assert.ok(same(AutoMovieEngineGeometry.buildMeshQueryHierarchy([]), {
        type: "leaf",
        low: [Infinity, Infinity, Infinity],
        high: [-Infinity, -Infinity, -Infinity],
        triangles: [],
      }), "empty");
    const own: IBox[] = [box(0, 0)];
    const held = AutoMovieEngineGeometry.buildMeshQueryHierarchy(own);
    own.push(box(7, 0));
    assert.deepEqual(ids(held), [0, 7], "own array");

    // 2.
    for (const axis of [0, 1, 2]) {
      const sorted: IBox[] = count(13).map((k: number): IBox => box(k, axis));
      assert.ok(same(
          AutoMovieEngineGeometry.buildMeshQueryHierarchy(descending(13, axis)),
          branch(leaf(sorted.slice(0, 6)), leaf(sorted.slice(6))),
        ), `axis ${axis}`);
    }

    // 3.
    const tied: IBox[] = count(13).map(
      (id: number): IBox => ({
        id,
        low: [-2, -2, -2],
        high: [2, 2, 2],
        centre: [0, 0, 0],
      }),
    );
    assert.deepEqual(ids(AutoMovieEngineGeometry.buildMeshQueryHierarchy([...tied])), count(13), "stable");
    const widths: IBox[] = count(13).map(
      (id: number): IBox => ({
        id,
        low: [id, -id, 0],
        high: [id + 1, 1 - id, 1],
        centre: [id + 0.5, 0.5 - id, 0.5],
      }),
    );
    assert.ok(same(
        AutoMovieEngineGeometry.buildMeshQueryHierarchy([...widths].reverse()),
        branch(leaf(widths.slice(0, 6)), leaf(widths.slice(6))),
      ), "x before y");

    // 4.
    const deep = AutoMovieEngineGeometry.buildMeshQueryHierarchy(
      descending(25, 2),
    );
    const z: IBox[] = count(25).map((k: number): IBox => box(k, 2));
    assert.ok(same(
        deep,
        branch(
          leaf(z.slice(0, 12)),
          branch(leaf(z.slice(12, 18)), leaf(z.slice(18))),
        ),
      ) && same(bounds(z), { low: [-2, -2, -2], high: [-1, -1, 23] }), "deep");

    // 5.
    function shift(b: IBox): IBox {
      return {
        id: b.id,
        low: [b.low[0]! + 10, b.low[1]!, b.low[2]!],
        high: [b.high[0]! + 10, b.high[1]!, b.high[2]!],
        centre: [b.centre[0]! + 10, b.centre[1]!, b.centre[2]!],
      };
    }
    const moved = count(13).map((k: number): IBox => shift(box(k, 0)));
    const source = AutoMovieEngineGeometry.buildMeshQueryHierarchy(
      descending(13, 0),
    );
    const withExtraTriangles = { ...source, triangles: [box(99, 0)] };
    assert.ok(same(
        AutoMovieEngineGeometry.refitMeshQueryHierarchy(
          withExtraTriangles,
          shift,
        ),
        branch(leaf(moved.slice(0, 6)), leaf(moved.slice(6))),
      ) && same(bounds(moved), { low: [8, -2, -2], high: [21, -1, -1] }), "refit");
  });
});

describe("AutoMovieEngineGeometry.createMeshRayCaster", (): void => {
  /**
   * Every face remains reachable across a sampled median partition.
   *
   * @evidence contracts/development/common.md#meaningful-documentation A permutation of 607 separated faces exercises the large-range selection branch.
   * @evidence contracts/development/testing.md#behavioral-verification Casts through each face of one prepared public caster at an inclusive distance.
   * @evidence contracts/development/testing.md#independent-expectations Each ray starts one metre above the interior of exactly one horizontal triangle, whose input ordinal is known.
   */
  test("every face remains reachable across a sampled median partition", (): void => {
    const positions: number[] = [];
    const origins: [number, number, number][] = [];
    for (let ordinal = 0; ordinal < 607; ++ordinal) {
      const x: number = 2 * ((ordinal * 307) % 607);
      positions.push(x, 0, 0, x + 1, 0, 0, x, 1, 0);
      origins.push([x + 0.25, 0.25, 1]);
    }
    const caster = AutoMovieEngineGeometry.createMeshRayCaster({
      positions,
      indices: null,
      normals: null,
      uvs: null,
      skin: null,
    });
    for (const [triangle, origin] of origins.entries()) {
      const hit = caster.nearestHit(origin, [0, 0, -1], 1, 1);
      assert.ok(hit?.triangle === triangle && hit.distance === 1, `one metre above triangle ${triangle}`);
    }
  });
});

describe("AutoMovieEngineGeometry.createMeshDeformer", (): void => {
  /**
   * Placement (`transformMesh`) and deformation (`createMeshDeformer`) keep each
   * vertex's physical source and refuse to separate declared aliases.
   *
   * Fixture: the unit right triangle plus a fourth vertex at the origin aliasing
   * vertex 0 (sources 0, 1, 2, 0); a field lifting z by 0.1 within radius 2.
   *
   * Scenarios:
   *
   * 1. A mirroring placement (-1, 2, 1) copies the lineage and reverses the winding
   *    to (0, 2, 1); editing its lineage changes the source's none.
   * 2. Two aliases 0.49 nm apart share a vertex; scaling x by 10 would split them
   *    and is refused ("physicalVertices", "aliases disagree").
   * 3. The common field keeps the aliases (0, 1, 2, 0) and the partition
   *    (`createMeshPhysicalPartitionMatcher`); its lineage is a copy; a
   *    per-vertex influence zero at the alias would split it and is refused.
   * 4. Beside a legacy copy, an influence zero at the legacy vertex 7 keeps null
   *    legacy entries, recomputes them to 0, 1, 2, 0, 3, 4, 5, 6 and no longer
   *    matches the partition.
   * 5. A reference -1 is refused by both; a zero-area triangle is refused despite
   *    its sources ("nonzero source and output area without overflow").
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names alias preservation through placement and deformation, mirrors, legacy recomputation and malformed influence.
   * @evidence contracts/development/testing.md#behavioral-verification Places and deforms explicit-lineage and mixed legacy triangles, then observes winding, source partition and alias disagreement refusals.
   * @evidence contracts/development/testing.md#independent-expectations An x mirror reverses triangle winding. Tenfold stretch carries 0.49 nm beyond its original grid cell. Equal field samples preserve aliases and deliberately different samples separate them.
   */
  test("placement (`transformMesh`) and deformation (`createMeshDeformer`) keep each vertex's physical source and refuse to separate declared aliases", (): void => {
    const mesh: IAutoMovieMesh = createPhysicalMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0],
      [0, 1, 2],
      [0, 1, 2, 0],
    );
    function vertices(m: IAutoMovieMesh): number[] {
      return AutoMovieEngineMath.resolveMeshPhysicalVertices(m).vertices;
    }
    const deform = AutoMovieEngineGeometry.createMeshDeformer([
      {
        center: { x: 0, y: 0, z: 0 },
        radius: { x: 2, y: 2, z: 2 },
        displacement: { x: 0, y: 0, z: 0.1 },
        stretch: { x: 0, y: 0, z: 0 },
      },
    ]);
    function influence(
      n: number,
      zero: number,
    ): { weight: number; gradient: IAutoMovieVector3 }[] {
      return Array.from({ length: n }, (_: unknown, i: number) => ({
        weight: i === zero ? 0 : 1,
        gradient: { x: 0, y: 0, z: 0 },
      }));
    }
    function owned(label: string, out: IAutoMovieMesh): void {
      out.physicalVertices!.sources[0]!.id = 99;
      out.physicalVertices!.vertices[0] = null;
      assert.equal(mesh.physicalVertices!.sources[0]!.id, 0, `${label} sources kept`);
      assert.equal(mesh.physicalVertices!.vertices[0], 0, `${label} vertices kept`);
    }

    // 1.
    const placed: IAutoMovieMesh = AutoMovieEngineGeometry.transformMesh(mesh, {
      scale: { x: -1, y: 2, z: 1 },
    });
    assert.deepEqual(placed.physicalVertices, mesh.physicalVertices, "mirror lineage");
    assert.deepEqual(placed.indices, [0, 2, 1], "mirror winding");
    owned("placement", placed);

    // 2.
    const grid: IAutoMovieMesh = createPhysicalMesh(
      [0, 0, 0, 0.49e-9, 0, 0],
      [],
      [0, 0],
    );
    assert.deepEqual(vertices(grid), [0, 0], "grid aliases");
    assert.ok(throwsError(
        (): unknown =>
          AutoMovieEngineGeometry.transformMesh(grid, {
            scale: { x: 10, y: 1, z: 1 },
          }),
        ["physicalVertices", "aliases disagree"],
      ), "scale splits");

    // 3.
    const deformed: IAutoMovieMesh = deform(mesh);
    assert.deepEqual(vertices(deformed), [0, 1, 2, 0], "common field");
    assert.equal(AutoMovieEngineMath.createMeshPhysicalPartitionMatcher(mesh)(deformed), true, "partition kept");
    owned("deformation", deformed);
    assert.ok(throwsError(
        (): unknown => deform(mesh, influence(4, 3)),
        ["physicalVertices", "aliases disagree"],
      ), "influence splits");

    // 4.
    const mixed: IAutoMovieMesh = AutoMovieEngineGeometry.mergeMeshes([
      mesh,
      createPhysicalMesh(mesh.positions, [0, 1, 2]),
    ]);
    const changed: IAutoMovieMesh = deform(mixed, influence(8, 7));
    assert.deepEqual(changed.physicalVertices!.vertices.slice(4), [null, null, null, null], "legacy null");
    assert.deepEqual(vertices(changed), [0, 1, 2, 0, 3, 4, 5, 6], "legacy recomputed");
    assert.equal(AutoMovieEngineMath.createMeshPhysicalPartitionMatcher(mixed)(changed), false, "partition changed");

    // 5.
    const invalid: IAutoMovieMesh = createPhysicalMesh(
      mesh.positions,
      mesh.indices,
      [0, 1, 2, 0],
    );
    invalid.physicalVertices!.vertices[0] = -1;
    assert.ok(throwsError(
        (): unknown => AutoMovieEngineGeometry.transformMesh(invalid, {}),
        "physicalVertices",
      ), "placement refuses");
    assert.ok(throwsError((): unknown => deform(invalid), "physicalVertices"), "deformer refuses");
    assert.ok(throwsError(
        (): unknown =>
          deform(
            createPhysicalMesh([0, 0, 0, 0, 0, 0, 1, 0, 0], [0, 1, 2], [0, 1, 2]),
          ),
        "nonzero source and output area without overflow",
      ), "zero area");
  });
});

describe("AutoMovieEngineGeometry.mergeMeshes", (): void => {
  /**
   * `mergeMeshes` keeps each member's physical source lineage, and legacy
   * (source-less) vertices stay a position-derived cohort.
   *
   * Fixture: triangle A (0,0,0), (1,0,0), (0,1,0) with sources 11, 12, 13 and
   * triangle B (1,0,0), (0,0,0), (0,-1,0) with 12, 11, 14, both in the domain
   * `actual-instance`: they share the edge 11-12 wound oppositely.
   *
   * Scenarios:
   *
   * 1. A + B resolves to 0, 1, 2, 1, 0, 3 and validates as a manifold; (A + B) + A
   *    resolves to 0, 1, 2, 1, 0, 3, 0, 1, 2 with the same lineage as A + (B +
   *    A).
   * 2. B's sources in another domain share nothing with A: 0..5.
   * 3. A beside a legacy copy and its unindexed twin publishes null for the legacy
   *    vertices and resolves them as one cohort, 0, 1, 2, 3, 4, 5, 3, 4, 5;
   *    moving a legacy position recomputes it (6 at the moved vertex).
   * 4. A merged with itself moved 2 m is refused ("physicalVertices", "aliases
   *    disagree"); a member with a negative reference is refused.
   * 5. Editing the merged lineage changes no member's; legacy-only and empty merges
   *    carry no lineage.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names shared and disjoint domains, grouping, legacy behaviour, ownership and malformed lineage.
   * @evidence contracts/development/testing.md#behavioral-verification Merges related, independent and legacy meshes and reads actual physical vertices and topology, then changes placement and returned lineage.
   * @evidence contracts/development/testing.md#independent-expectations Equal source IDs in one domain share the literal edge with opposite traversal. Other domains retain distinct entries. A declared alias moved 2 m no longer shares its required grid cell.
   */
  test("`mergeMeshes` keeps each member's physical source lineage, and legacy (source-less) vertices stay a position-derived cohort", (): void => {
    const a: IAutoMovieMesh = createPhysicalMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 2],
      [11, 12, 13],
      "actual-instance",
    );
    const b: IAutoMovieMesh = createPhysicalMesh(
      [1, 0, 0, 0, 0, 0, 0, -1, 0],
      [0, 1, 2],
      [12, 11, 14],
      "actual-instance",
    );
    function vertices(mesh: IAutoMovieMesh): number[] {
      return AutoMovieEngineMath.resolveMeshPhysicalVertices(mesh).vertices;
    }

    // 1.
    const combined: IAutoMovieMesh = AutoMovieEngineGeometry.mergeMeshes([a, b]);
    assert.deepEqual(vertices(combined), [0, 1, 2, 1, 0, 3], "shared edge");
    assert.deepEqual(AutoMovieEngineShapeValidation.validateMeshTopology({ mesh: combined }), { success: true, value: null }, "manifold");
    const remerged: IAutoMovieMesh = AutoMovieEngineGeometry.mergeMeshes([
      combined,
      a,
    ]);
    assert.deepEqual(vertices(remerged), [0, 1, 2, 1, 0, 3, 0, 1, 2], "remerge");
    assert.deepEqual(remerged.physicalVertices, AutoMovieEngineGeometry.mergeMeshes([
        a,
        AutoMovieEngineGeometry.mergeMeshes([b, a]),
      ]).physicalVertices, "regrouped");

    // 2.
    const other: IAutoMovieMesh = createPhysicalMesh(
      b.positions,
      b.indices,
      [12, 11, 14],
      "other-instance",
    );
    assert.deepEqual(vertices(AutoMovieEngineGeometry.mergeMeshes([a, other])), [0, 1, 2, 3, 4, 5], "other domain");

    // 3.
    const bare: IAutoMovieMesh = createPhysicalMesh(a.positions, a.indices);
    const mixed: IAutoMovieMesh = AutoMovieEngineGeometry.mergeMeshes([
      a,
      bare,
      createPhysicalMesh(bare.positions, null),
    ]);
    assert.deepEqual(mixed.physicalVertices!.vertices, [
      0,
      1,
      2,
      null,
      null,
      null,
      null,
      null,
      null,
    ], "null legacy");
    assert.deepEqual(vertices(mixed), [0, 1, 2, 3, 4, 5, 3, 4, 5], "legacy cohort");
    mixed.positions[18] = 2;
    assert.deepEqual(vertices(mixed), [0, 1, 2, 3, 4, 5, 6, 4, 5], "recomputed");

    // 4.
    const moved: IAutoMovieMesh = AutoMovieEngineGeometry.transformMesh(a, {
      translation: { x: 2, y: 0, z: 0 },
    });
    assert.ok(throwsError(
        (): unknown => AutoMovieEngineGeometry.mergeMeshes([a, moved]),
        ["physicalVertices", "aliases disagree"],
      ), "moved alias");
    const malformed: IAutoMovieMesh = createPhysicalMesh(
      a.positions,
      a.indices,
      [11, 12, 13],
    );
    malformed.physicalVertices!.vertices[0] = -1;
    assert.ok(throwsError(
        (): unknown => AutoMovieEngineGeometry.mergeMeshes([a, malformed]),
        "physicalVertices",
      ), "malformed member");

    // 5.
    combined.physicalVertices!.sources[0]!.domain = "mutated-output";
    combined.physicalVertices!.vertices[0] = null;
    assert.equal(a.physicalVertices!.sources[0]!.domain, "actual-instance", "member sources kept");
    assert.equal(a.physicalVertices!.vertices[0], 0, "member vertices kept");
    assert.equal(AutoMovieEngineGeometry.mergeMeshes([bare]).physicalVertices, undefined, "legacy only");
    assert.equal(AutoMovieEngineGeometry.mergeMeshes([]).physicalVertices, undefined, "empty");
  });
});

describe("AutoMovieEngineGeometry.realizeGeometry", (): void => {
  /**
   * `realizeGeometry(geometry, requirement?)` resolves a geometry recipe
   * through its owner: a primitive tessellates, a mesh is borrowed, a bicubic
   * atlas realizes, and only "complete" refuses an incomplete atlas.
   *
   * Scenarios:
   *
   * 1. A unit box primitive equals `tessellateToMesh` of it, complete, no
   *    diagnostics.
   * 2. A mesh is returned as the same object.
   * 3. The bicubic plane equals `realizeBicubicAtlas64` of it.
   * 4. An eight-patch elliptic loft atlas limited to one cell is incomplete: shown
   *    for "display", refused for "complete" ("Bicubic atlas processing is
   *    incomplete").
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names dispatch to each recipe owner, mesh reference identity and the difference between display and complete processing.
   * @evidence contracts/development/testing.md#behavioral-verification Dispatches primitive, mesh and atlas inputs, comparing the generated data with the direct owner and querying both policies on an exhausted atlas.
   * @evidence contracts/development/testing.md#independent-expectations Dispatch should return the exact mesh input reference or the matched owner's result. A one-cell budget cannot process every patch of the eight-patch fixture.
   */
  test("realizeGeometry resolves a geometry recipe through its owner", (): void => {
    // 1.
    const shape: IAutoMoviePrimitiveShape = {
      type: "box",
      width: 1,
      height: 1,
      depth: 1,
    };
    assert.deepEqual(AutoMovieEngineGeometry.realizeGeometry({ type: "primitive", shape }).value, {
        mesh: AutoMovieEngineGeometry.tessellateToMesh(shape),
        complete: true,
        diagnostics: [],
      }, "primitive");

    // 2.
    const mesh: IAutoMovieMesh = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      indices: [0, 1, 2],
      normals: null,
      uvs: null,
      skin: null,
    };
    assert.ok(AutoMovieEngineGeometry.realizeGeometry({ type: "mesh", mesh }).value?.mesh ===
        mesh, "borrowed");

    // 3.
    const plane = createBicubicPlaneRecipe();
    assert.deepEqual(AutoMovieEngineGeometry.realizeGeometry(plane), AutoMovieEngineGeometry.realizeBicubicAtlas64(plane), "atlas");

    // 4.
    const starved = ellipticAtlasValue({
      loft: {
        spans: [0, 1].map((i: number) => ({
          interval: {
            lowerY: i * 0.05,
            upperY: (i + 1) * 0.05,
          },
          radiusX: [0.02, 0.02, 0.02, 0.02] satisfies [
            number,
            number,
            number,
            number,
          ],
          radiusZ: [0.01, 0.01, 0.01, 0.01] satisfies [
            number,
            number,
            number,
            number,
          ],
          centreX: [0, 0, 0, 0] satisfies [number, number, number, number],
          centreZ: [0, 0, 0, 0] satisfies [number, number, number, number],
        })),
      },
      topologyDomain: "analytic-cylinder",
      tolerance: 0.0001,
      maxCells: 1,
      maxVertices: 30_000,
    }).geometry;
    const rejected = AutoMovieEngineGeometry.realizeGeometry(starved);
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    assert.ok(rejected.errors.some(({ reason }) => reason.includes("resource-unprocessed")));
    const retained = AutoMovieEngineGeometry.realizeGeometry({
      ...starved,
      cellBudgetPolicy: "retain-coarse",
    });
    assert.ok(!retained.success && retained.value !== null);
    assert.equal(retained.value.complete, false);
    assert.ok(retained.value.mesh.indices!.length > 0);
    assert.ok(retained.errors.some(({ reason }) => reason.includes("resource-unprocessed")));
  });
});
