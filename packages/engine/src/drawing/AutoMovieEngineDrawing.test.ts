import assert from "node:assert/strict";
import { nclose, throwsError, vclose } from "@automovie/config";
import { type AutoMovieQuantityBasis, type AutoMovieQuantitySubject, type AutoMovieQuantityUnit, type IAutoMovieBuiltBoundary, type IAutoMovieBuiltElement, IAutoMovieBuiltEnvironment, type IAutoMovieBuiltOpening, IAutoMovieBuiltSpace, IAutoMovieDrawing, type IAutoMovieDrawingDimension, IAutoMovieDrawingFeature, type IAutoMovieDrawingFeatureResolution, type IAutoMovieDrawingFrame, type IAutoMovieDrawingGap, type IAutoMovieDrawingLine, type IAutoMovieDrawingOpeningMark, type IAutoMovieDrawingPoint, type IAutoMovieDrawingRegion, type IAutoMovieDrawingSchedule, type IAutoMovieDrawingScheduleRow, IAutoMovieDrawingSpacePlace, type IAutoMovieDrawingTriangle, IAutoMovieDrawingView, type IAutoMovieFootprintRing, type IAutoMovieHalfSpacePlane, type IAutoMovieModel, type IAutoMovieModelPart, type IAutoMovieOpeningArc, type IAutoMovieOpeningProfile, type IAutoMoviePlanarPoint, type IAutoMovieQuantityContributor, type IAutoMovieQuantityFinding, type IAutoMovieQuantityReport, type IAutoMovieRegionTriangulation, type IAutoMovieTransform, type IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEnginePlanarRegion } from "../geometry/AutoMovieEnginePlanarRegion";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { canonicalDrawingCell as drawingCell } from "../internal/test/engine/canonicalDrawingCell";
import { canonicalDrawingEnvironment as drawingEnvironment } from "../internal/test/engine/canonicalDrawingEnvironment";
import { canonicalDrawingPlace as drawingPlace } from "../internal/test/engine/canonicalDrawingPlace";
import { canonicalDrawingStyle as drawingStyle } from "../internal/test/engine/canonicalDrawingStyle";
import { canonicalDrawingView as drawingView } from "../internal/test/engine/canonicalDrawingView";
import { withDrawingOpeningTypes } from "../internal/test/engine/withDrawingOpeningTypes";
import { test12ValuesClose } from "../internal/test/engine/test12ValuesClose";
import { AutoMovieEngineSpace } from "../space/AutoMovieEngineSpace";
import { AutoMovieEngineDrawing } from "./AutoMovieEngineDrawing";

function readDrawingSchedule(
  input: Parameters<typeof AutoMovieEngineDrawing.deriveAutoMovieDrawingSchedule>[0],
): IAutoMovieDrawingSchedule {
  const result = AutoMovieEngineDrawing.deriveAutoMovieDrawingSchedule(input);
  assert.ok(result.success);
  return result.value;
}

function drawnTriangles(
  polygon: Parameters<typeof AutoMovieEngineDrawing.triangulateAutoMoviePolygon>[0],
): [number, number, number][] {
  const result = AutoMovieEngineDrawing.triangulateAutoMoviePolygon(polygon);
  assert.ok(result.success);
  return result.value;
}

function drawingTriangulationRefused(
  polygon: Parameters<typeof AutoMovieEngineDrawing.triangulateAutoMoviePolygon>[0],
  reason: string,
): boolean {
  const result = AutoMovieEngineDrawing.triangulateAutoMoviePolygon(polygon);
  return !result.success &&
    result.value === null &&
    result.errors.some((finding) => finding.reason.includes(reason));
}

describe("AutoMovieEngineDrawing", (): void => {
  test("clips triangles at the drawing plane", (): void => {
    /** The plane z = 0 whose normal +Z faces the viewer. */
    const FRAME: IAutoMovieDrawingFrame = {
      origin: { x: 0, y: 0, z: 0 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      normal: { x: 0, y: 0, z: 1 },
    };

    const behind: IAutoMovieDrawingTriangle = {
      a: { x: 0, y: 0, z: -1 },
      b: { x: 1, y: 0, z: -1 },
      c: { x: 0, y: 1, z: -1 },
    };
    const ahead: IAutoMovieDrawingTriangle = {
      a: { x: 0, y: 0, z: 1 },
      b: { x: 1, y: 0, z: 1 },
      c: { x: 0, y: 1, z: 1 },
    };
    assert.deepEqual(
      AutoMovieEngineDrawing.clipAutoMovieDrawingTriangles(FRAME, [
        behind,
        ahead,
      ]),
      [behind],
      "whole and dropped",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.clipAutoMovieDrawingTriangles(FRAME, [
        {
          a: { x: 0, y: 0, z: -1 },
          b: { x: 1, y: 0, z: 1 },
          c: { x: 0, y: 1, z: 1 },
        },
      ]),
      [
        {
          a: { x: 0, y: 0, z: -1 },
          b: { x: 0.5, y: 0, z: 0 },
          c: { x: 0, y: 0.5, z: 0 },
        },
      ],
      "a cut triangle",
    );
  });

  test("identifies plan and section cuts", (): void => {
    assert.equal(
      AutoMovieEngineDrawing.autoMovieDrawingHasCut("plan") &&
        AutoMovieEngineDrawing.autoMovieDrawingHasCut("section"),
      true,
      "plan and section cut",
    );
    assert.equal(
      !AutoMovieEngineDrawing.autoMovieDrawingHasCut("elevation"),
      true,
      "elevation does not",
    );
  });

  test("constructs a circular opening arc from its chord and bulge", (): void => {
    /** Rounding of a few trigonometric terms. */
    const ROUNDING: number = 1e-12;

    const arc: IAutoMovieOpeningArc | null =
      AutoMovieEngineDrawing.autoMovieOpeningArc(
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        1,
      );
    assert.equal(
      arc !== null &&
        nclose(arc.center.x, 1, ROUNDING) &&
        nclose(arc.center.y, 0, ROUNDING) &&
        nclose(arc.radius, 1, ROUNDING) &&
        nclose(arc.start, Math.PI, ROUNDING) &&
        nclose(arc.sweep, -Math.PI, ROUNDING),
      true,
      "a half circle",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieOpeningArc(
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        0,
      ),
      null,
      "a straight edge",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieOpeningArc(
        { x: 1, y: 1 },
        { x: 1, y: 1 },
        1,
      ),
      null,
      "no chord",
    );
  });

  test("openingArea and openingExtent measure an opening's outline", (): void => {
    /** A 2 m wide, 1 m tall rectangle, straight edged. */
    const RECTANGLE: IAutoMovieOpeningProfile = {
      outline: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 2, y: 1 },
        { x: 0, y: 1 },
      ],
    };

    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieOpeningArea(RECTANGLE),
      2,
      "area",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieOpeningExtent(RECTANGLE),
      {
        width: 2,
        height: 1,
      },
      "extent",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieOpeningArea({
        outline: [...RECTANGLE.outline].reverse(),
      }),
      2,
      "clockwise area",
    );
  });

  test("openingHasArc says whether any edge of an opening profile bulges", (): void => {
    /** Three corners of a triangle. */
    const OUTLINE: IAutoMoviePlanarPoint[] = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ];

    assert.equal(
      AutoMovieEngineDrawing.autoMovieOpeningHasArc({
        outline: OUTLINE,
        bulges: [0, 0.5, 0],
      }),
      true,
      "a bulge",
    );
    assert.equal(
      !AutoMovieEngineDrawing.autoMovieOpeningHasArc({
        outline: OUTLINE,
        bulges: [0, 0, 0],
      }) && !AutoMovieEngineDrawing.autoMovieOpeningHasArc({ outline: OUTLINE }),
      true,
      "straight edges",
    );
  });

  test("drawingPlaneDistance is the signed distance of a point from the frame's plane", (): void => {
    /** Rounding of one dot product. */
    const ROUNDING: number = 1e-12;

    /** The plane through (0, 1, 0) with normal +Z. */
    const FRAME: IAutoMovieDrawingFrame = {
      origin: { x: 0, y: 1, z: 0 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      normal: { x: 0, y: 0, z: 1 },
    };

    assert.equal(
      nclose(
        AutoMovieEngineDrawing.autoMovieDrawingPlaneDistance(FRAME, {
          x: 9,
          y: 4,
          z: 2,
        }),
        2,
        ROUNDING,
      ) &&
        nclose(
          AutoMovieEngineDrawing.autoMovieDrawingPlaneDistance(FRAME, {
            x: 0,
            y: 0,
            z: -3,
          }),
          -3,
          ROUNDING,
        ),
      true,
      "signed along the normal",
    );
    assert.equal(
      nclose(
        AutoMovieEngineDrawing.autoMovieDrawingPlaneDistance(FRAME, {
          x: 5,
          y: -7,
          z: 0,
        }),
        0,
        ROUNDING,
      ),
      true,
      "in the plane",
    );
  });

  test("drawingPolygonArea is the shoelace area of a closed ring, unsigned", (): void => {
    const rectangle: IAutoMovieDrawingPoint[] = [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 3, y: 2 },
      { x: 0, y: 2 },
    ];
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieDrawingPolygonArea(rectangle),
      6,
      "counter-clockwise",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieDrawingPolygonArea(
        [...rectangle].reverse(),
      ),
      6,
      "clockwise",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieDrawingPolygonArea([
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        { x: 0, y: 3 },
      ]),
      6,
      "a triangle",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieDrawingPolygonArea([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ]),
      0,
      "two corners",
    );
  });

  test("projects world points onto the drawing frame", (): void => {
    /** Rounding of one dot product. */
    const ROUNDING: number = 1e-12;

    /** A frame at (1, 1, 0) looking along +Z with right +X and up +Y. */
    const FRAME: IAutoMovieDrawingFrame = {
      origin: { x: 1, y: 1, z: 0 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      normal: { x: 0, y: 0, z: 1 },
    };

    const page: { x: number; y: number } =
      AutoMovieEngineDrawing.projectAutoMovieDrawingPoint(FRAME, {
        x: 4,
        y: 3,
        z: 7,
      });
    assert.equal(
      nclose(page.x, 3, ROUNDING) && nclose(page.y, 2, ROUNDING),
      true,
      "right and up offsets",
    );
  });

  test("drawingRange is the least and greatest of a sequence of values", (): void => {
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieDrawingRange([2, -1, 5]),
      { min: -1, max: 5 },
      "minimum and maximum",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.autoMovieDrawingRange([]),
      {
        min: Infinity,
        max: -Infinity,
      },
      "an empty sequence",
    );
  });

  test("rounds both page coordinates and canonicalizes negative zero", (): void => {
    assert.deepEqual(
      AutoMovieEngineDrawing.roundAutoMovieDrawingPoint({
        x: 0.1234564,
        y: 0.1234566,
      }),
      { x: 0.123456, y: 0.123457 },
      "six decimals",
    );
    assert.equal(
      Object.is(
        AutoMovieEngineDrawing.roundAutoMovieDrawingPoint({ x: -1e-9, y: 0 }).x,
        0,
      ),
      true,
      "no negative zero",
    );
  });

  test("roundDrawingScalar rounds to six decimal places, halves upward, and never returns −0", (): void => {
    assert.deepEqual(
      AutoMovieEngineDrawing.roundAutoMovieDrawingScalar(1.23456749),
      1.234567,
      "down",
    );
    assert.deepEqual(
      AutoMovieEngineDrawing.roundAutoMovieDrawingScalar(1.23456751),
      1.234568,
      "up",
    );
    assert.equal(
      Object.is(
        AutoMovieEngineDrawing.roundAutoMovieDrawingScalar(-0.0000001),
        0,
      ),
      true,
      "no negative zero",
    );
  });

  test("triangulates a simple polygon without changing its area", (): void => {
    /** Rounding of a few areas of small integers. */
    const ROUNDING: number = 1e-12;

    /** Unit-square corners, counter-clockwise. */
    const SQUARE: IAutoMoviePlanarPoint[] = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ];

    /** An L of area 3 (three unit cells), counter-clockwise and concave. */
    const ELL: IAutoMoviePlanarPoint[] = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 0, y: 2 },
    ];

    /** Sum of the triangles' unsigned areas. */
    function area(
      polygon: readonly IAutoMoviePlanarPoint[],
      triangles: Array<[number, number, number]>,
    ): number {
      return triangles.reduce(
        (sum: number, [i, j, k]: [number, number, number]): number =>
          sum +
          Math.abs(
            (polygon[j]!.x - polygon[i]!.x) * (polygon[k]!.y - polygon[i]!.y) -
              (polygon[j]!.y - polygon[i]!.y) * (polygon[k]!.x - polygon[i]!.x),
          ) /
            2,
        0,
      );
    }

    const square: Array<[number, number, number]> =
      drawnTriangles(SQUARE);
    const reversed: Array<[number, number, number]> =
      drawnTriangles([...SQUARE].reverse());
    assert.equal(
      square.length === 2 &&
        reversed.length === 2 &&
        nclose(area(SQUARE, square), 1, ROUNDING) &&
        nclose(area([...SQUARE].reverse(), reversed), 1, ROUNDING),
      true,
      "a square in both windings",
    );
    const ell: Array<[number, number, number]> =
      drawnTriangles(ELL);
    assert.equal(
      ell.length === 4 && nclose(area(ELL, ell), 3, ROUNDING),
      true,
      "a concave L",
    );
    assert.deepEqual(
      drawnTriangles(SQUARE.slice(0, 3))
        .length,
      1,
      "a triangle",
    );
    assert.equal(
      drawingTriangulationRefused(
        SQUARE.slice(0, 2),
        "at least 3 corners",
      ),
      true,
      "two corners",
    );
  });
});

describe("AutoMovieEngineDrawing annotation resolution", (): void => {
  /** The same design with the wall flattened along its own local X. */
  function collapsedWall(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      elements: environment.elements.map(
        (element: IAutoMovieBuiltElement): IAutoMovieBuiltElement =>
          element.id === "north-wall"
            ? {
                ...element,
                transform: {
                  ...element.transform,
                  scale: { x: 0, y: 1, z: 1 },
                },
              }
            : element,
      ),
    };
  }

  /** The same design with the slab's geometry owned by the builder. */
  function externalModel(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      models: environment.models.filter(
        (model: IAutoMovieModel): boolean => model.id !== "slab",
      ),
      modelReferences: ["slab"],
    };
  }

  /** The same design with the slab's model carrying vertices and no triangle. */
  function emptyGeometry(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      models: environment.models.map((model: IAutoMovieModel): IAutoMovieModel =>
        model.id === "slab"
          ? {
              ...model,
              parts: [
                {
                  ...model.parts[0]!,
                  geometry: {
                    type: "mesh" as const,
                    mesh: {
                      positions: [0, 0, 0, 1, 0, 0, 0, 0, 1],
                      normals: null,
                      uvs: null,
                      indices: [],
                      skin: null,
                    },
                  },
                },
              ],
            }
          : model,
      ),
    };
  }

  /** The same design with the slab replaced by one welded-corner sliver triangle. */
  function sliverSlab(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      models: environment.models.map((model: IAutoMovieModel): IAutoMovieModel =>
        model.id === "slab"
          ? {
              ...model,
              parts: [
                {
                  ...model.parts[0]!,
                  geometry: {
                    type: "mesh" as const,
                    mesh: {
                      positions: [0, 0, 0, 1e-7, 0, 0, 0, 0, 1],
                      normals: null,
                      uvs: null,
                      indices: [0, 1, 2],
                      skin: null,
                    },
                  },
                },
              ],
            }
          : model,
      ),
    };
  }

  /**
   * The wall and a pilaster beside it, as two model parts in either order.
   *
   * `reversed` writes the same two parts the other way round. Nothing about the
   * building changed, only the order the model file happens to list its parts in,
   * and a canonical feature order must not care: if it did, editing a model would
   * renumber every note on every sheet that cites it.
   */
  function twoPartWall(
    environment: IAutoMovieBuiltEnvironment,
    reversed: boolean,
  ): IAutoMovieBuiltEnvironment {
    const body: IAutoMovieModelPart = environment.models.find(
      (model: IAutoMovieModel): boolean => model.id === "wall",
    )!.parts[0]!;
    const parts: IAutoMovieModelPart[] = [
      body,
      {
        ...body,
        id: "wall-pilaster",
        geometry: {
          type: "primitive" as const,
          shape: { type: "box" as const, width: 0.4, height: 3, depth: 0.4 },
        },
        transform: drawingPlace(3.2, 0, 0),
      },
    ];
    return {
      ...environment,
      models: environment.models.map((model: IAutoMovieModel): IAutoMovieModel =>
        model.id === "wall"
          ? { ...model, parts: reversed ? [...parts].reverse() : parts }
          : model,
      ),
    };
  }

  /** The same design with the wall moved half a metre along the plan. */
  function movedWall(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      elements: environment.elements.map(
        (element: IAutoMovieBuiltElement): IAutoMovieBuiltElement =>
          element.id === "north-wall"
            ? { ...element, transform: drawingPlace(3.5, 1.5, 0.1) }
            : element,
      ),
    };
  }

  /**
   * A dimension follows the wall it is pinned to, or says out loud that it no
   * longer knows which wall that is.
   *
   * The fixture wall is a 6 x 3 x 0.2 box, so its welded geometry has 8 corners,
   * 18 edges (twelve of the box and six face diagonals) and 12 triangles. Those
   * counts are what a pinned target is checked against, and they are hand
   * arithmetic over the engine's own box tessellation rather than numbers read
   * back out of the resolver.
   *
   * Targets re-resolve against the supplied geometry: translating the wall moves
   * its note while preserving the length between two wall corners. A target
   * authored with count nine is stale against the existing eight-corner wall;
   * this checks a count mismatch without replacing the model's topology.
   *
   * Scenarios:
   *
   * 1. Vertex, edge, axis and centroid resolve to selected world positions; the face
   *    probe checks count and absent direction, not its centroid.
   * 2. Moving the wall re-resolves selected targets to their new places and changes
   *    the note position while preserving its measured length; the digest
   *    changes.
   * 3. A target authored against a different feature count is stale even though its
   *    index is still in range, and the reason names both counts.
   * 4. An index out of range, a fractional index, a bad axis index, a non-zero
   *    centroid index and mismatched axis or centroid counts are stale, with
   *    selected cause-specific reasons and current counts.
   * 5. A missing element, an element with no model, a runtime model the design does
   *    not carry, a missing part and a part with no geometry are each stale
   *    rather than resolved to something nearby.
   * 6. A dimension measures the page distance or the true 3D distance, and says
   *    which; a stale end makes the whole dimension stale with the failing end's
   *    reason, from either side.
   * 7. Reordering model parts preserves four selected corner positions and welded
   *    feature counts; collapsed-axis refusal is covered in 3..5.
   * 8. A sheet carrying a resolved note declares that it sized the note's anchor and
   *    not the lettering; a sheet whose every note is stale owes no text-extent
   *    gap, because it set no text at all.
   * 9. The digest tells apart two drawings that differ only in where a dimension
   *    stands, or only in where an id ends and its note's text begins.
   * 10. A view declaring one dimension id or one note id twice is refused by name,
   *     while one id shared between a dimension and a note is allowed.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Resolves the existing wall's feature families, derives dimensions/notes before and after translation, observes stale counts/indices/references, propagates stale ends, compares selected reordered-part corners and welded sliver counts, and checks note-extent gaps, selected digest distinctions and duplicate-id admission. Original scenarios 3..5, 7 and 9/10 run through their named internal helpers in the same sequence.
   * @evidence contracts/development/testing.md#independent-expectations The 6-by-3-by-0.2 authored box gives eight corners, eighteen tessellated edges, twelve triangles, selected endpoints and centre (3,1.5,0.1); translation adds 0.5 on x while a six-metre span stays six. The sloped plan distance is hypot(6,0.2); literal stale reasons, counts and null records supply independent guards. Reordered-part parity compares two product results and is limited to four selected corners.
   * @evidence contracts/development/common.md#meaningful-documentation Resolves features on a box wall, follows a translated target, and checks stale counts, indices, models and parts. Exercises page and world dimensions, stale ends, resolved notes, duplicate IDs and selected digest changes.
   */
  test("A dimension follows the wall it is pinned to, or says out loud that it no longer knows which wall that is", (): void => {
    const environment: IAutoMovieBuiltEnvironment = drawingEnvironment();
    function feature(
      overrides: Partial<IAutoMovieDrawingFeature>,
    ): IAutoMovieDrawingFeature {
      return {
        element: "north-wall",
        part: null,
        kind: "vertex",
        index: 0,
        count: null,
        ...overrides,
      };
    }
    function resolve(
      overrides: Partial<IAutoMovieDrawingFeature>,
      where: IAutoMovieBuiltEnvironment = environment,
    ): IAutoMovieDrawingFeatureResolution {
      return AutoMovieEngineDrawing.resolveAutoMovieDrawingFeature(
        where,
        feature(overrides),
      );
    }

    // 1. Every family resolves where the fixture puts it.
    assert.deepEqual(namedFacts([
        [
          "the wall has 8 welded corners and the first is its origin corner",
          (): boolean => {
            const corner: IAutoMovieDrawingFeatureResolution = resolve({
              kind: "vertex",
              index: 0,
            });
            return (
              corner.count === 8 &&
              corner.status === "resolved" &&
              vclose(corner.point!, { x: 0, y: 0, z: 0 }) &&
              corner.direction === null
            );
          },
        ],
        [
          "the last corner is the far top corner of the same box",
          (): boolean =>
            vclose(resolve({ kind: "vertex", index: 7 }).point!, {
              x: 6,
              y: 3,
              z: 0.2,
            }),
        ],
        [
          "the wall has 18 welded edges and the first runs through its thickness",
          (): boolean => {
            const edge: IAutoMovieDrawingFeatureResolution = resolve({
              kind: "edge",
              index: 0,
            });
            return (
              edge.count === 18 &&
              vclose(edge.point!, { x: 0, y: 0, z: 0.1 }) &&
              vclose(edge.direction!, { x: 0, y: 0, z: 1 })
            );
          },
        ],
        [
          "the wall face probe reports twelve triangles and no direction",
          (): boolean => {
            const face: IAutoMovieDrawingFeatureResolution = resolve({
              kind: "face",
              index: 0,
            });
            return face.count === 12 && face.direction === null;
          },
        ],
        [
          "the centroid of a box is the centre of the box",
          (): boolean => {
            const centre: IAutoMovieDrawingFeatureResolution = resolve({
              kind: "centroid",
              index: 0,
            });
            return (
              centre.count === 1 &&
              vclose(centre.point!, { x: 3, y: 1.5, z: 0.1 })
            );
          },
        ],
        [
          "each local axis resolves to the element's own origin and direction",
          (): boolean =>
            (
              [
                [0, { x: 1, y: 0, z: 0 }],
                [1, { x: 0, y: 1, z: 0 }],
                [2, { x: 0, y: 0, z: 1 }],
              ] as const
            ).every(
              ([index, direction]:
                | readonly [0, { readonly x: 1; readonly y: 0; readonly z: 0 }]
                | readonly [1, { readonly x: 0; readonly y: 1; readonly z: 0 }]
                | readonly [
                    2,
                    { readonly x: 0; readonly y: 0; readonly z: 1 },
                  ]): boolean => {
                const axis: IAutoMovieDrawingFeatureResolution = resolve({
                  kind: "axis",
                  index,
                });
                return (
                  axis.count === 3 &&
                  vclose(axis.point!, { x: 3, y: 1.5, z: 0.1 }) &&
                  vclose(axis.direction!, direction)
                );
              },
            ),
        ],
        [
          "a named part resolves the same geometry as the whole element",
          (): boolean =>
            vclose(
              resolve({ kind: "vertex", index: 7, part: "wall-body" }).point!,
              { x: 6, y: 3, z: 0.2 },
            ),
        ],
      ]), {
        "the wall has 8 welded corners and the first is its origin corner": true,
        "the last corner is the far top corner of the same box": true,
        "the wall has 18 welded edges and the first runs through its thickness": true,
        "the wall face probe reports twelve triangles and no direction": true,
        "the centroid of a box is the centre of the box": true,
        "each local axis resolves to the element's own origin and direction": true,
        "a named part resolves the same geometry as the whole element": true,
      }, "each feature family resolves to the fixture's own geometry");

    // 2. A moved wall moves its own notes.
    const moved: IAutoMovieBuiltEnvironment = movedWall(environment);
    assert.ok(vclose(resolve({ kind: "vertex", index: 7 }, moved).point!, {
        x: 6.5,
        y: 3,
        z: 0.2,
      }), "a moved wall carries its pinned corner with it");

    function dimensioned(
      where: IAutoMovieBuiltEnvironment,
      measure: "page" | "world",
    ): IAutoMovieDrawing {
      return AutoMovieEngineDrawing.deriveAutoMovieDrawing({
        environment: where,
        view: drawingView({
          id: "dimensioned",
          dimensions: [
            {
              id: "wall-length",
              from: feature({ kind: "vertex", index: 0, count: 8 }),
              to: feature({ kind: "vertex", index: 4, count: 8 }),
              measure,
            },
          ],
          annotations: [
            {
              id: "wall-note",
              text: "fair-faced blockwork",
              target: feature({ kind: "centroid", index: 0, count: 1 }),
            },
          ],
        }),
      });
    }
    const before: IAutoMovieDrawing = dimensioned(environment, "world");
    const after: IAutoMovieDrawing = dimensioned(moved, "world");
    assert.ok(test12ValuesClose(
        [before.dimensions[0]!.status, before.dimensions[0]!.value],
        ["resolved", 6],
      ), "a dimension between two corners is the wall's own 6 m length");
    assert.ok(test12ValuesClose(
        [before.annotations[0]!.status, before.annotations[0]!.at],
        ["resolved", { x: 3, y: -0.1 }],
      ), "the note resolves onto the page at the wall's own centre");
    assert.ok(test12ValuesClose(
        [
          after.dimensions[0]!.value,
          after.annotations[0]!.at,
          after.digest === before.digest,
        ],
        [6, { x: 3.5, y: -0.1 }, false],
      ), "a moved wall keeps its length and moves its note and its digest");
    assert.deepEqual(namedFacts([
        [
          "level",
          (): boolean =>
            nclose(dimensioned(environment, "page").dimensions[0]!.value!, 6),
        ],
        [
          "sloped",
          (): boolean =>
            nclose(
              AutoMovieEngineDrawing.deriveAutoMovieDrawing({
                environment,
                view: drawingView({
                  id: "sloped",
                  dimensions: [
                    {
                      id: "diagonal",
                      from: feature({ kind: "vertex", index: 0 }),
                      to: feature({ kind: "vertex", index: 7 }),
                      measure: "page",
                    },
                  ],
                }),
              }).dimensions[0]!.value!,
              Math.hypot(6, 0.2),
            ),
        ],
      ]), { level: true, sloped: true }, "a page dimension measures the drawing and a world dimension measures the building");

    // 3-5. Existing stale-target cases retain their original order.
    {
        // 3-5. Staleness.
        assert.deepEqual(namedFacts([
            [
              "a target authored against another count is stale though its index fits",
              (): boolean => {
                const stale: IAutoMovieDrawingFeatureResolution = resolve({
                  kind: "vertex",
                  index: 0,
                  count: 9,
                });
                return (
                  stale.status === "stale" &&
                  stale.count === 8 &&
                  stale.point === null &&
                  stale.reason ===
                    'element "north-wall" now has 8 vertex features, but the target was authored against 9'
                );
              },
            ],
            [
              "an index past the end is stale and says how many there are",
              (): boolean =>
                resolve({ kind: "vertex", index: 8 }).reason ===
                'element "north-wall" vertex index 8 is outside its 8 vertex features',
            ],
            [
              "a fractional index is stale rather than truncated",
              (): boolean => resolve({ kind: "edge", index: 1.5 }).status === "stale",
            ],
            [
              "a negative index is stale",
              (): boolean => resolve({ kind: "face", index: -1 }).status === "stale",
            ],
            [
              "an axis index outside 0..2, or between them, is stale",
              (): boolean =>
                resolve({ kind: "axis", index: 3 }).reason ===
                  'element "north-wall" axis index must be 0, 1 or 2, but was 3' &&
                resolve({ kind: "axis", index: -1 }).status === "stale" &&
                // A fractional axis names no axis; without an integral guard this
                // would select none of the three and be reported as a collapsed
                // scale, which is a true message about the wrong thing.
                resolve({ kind: "axis", index: 1.5 }).reason ===
                  'element "north-wall" axis index must be 0, 1 or 2, but was 1.5',
            ],
            [
              "an axis count that is not three is stale and reports the three",
              (): boolean => {
                const stale: IAutoMovieDrawingFeatureResolution = resolve({
                  kind: "axis",
                  index: 0,
                  count: 2,
                });
                return stale.status === "stale" && stale.count === 3;
              },
            ],
            [
              "a centroid index other than zero is stale",
              (): boolean =>
                resolve({ kind: "centroid", index: 1 }).reason ===
                'element "north-wall" centroid index must be 0, but was 1',
            ],
            [
              "a centroid count other than one is stale and reports the one",
              (): boolean => {
                const stale: IAutoMovieDrawingFeatureResolution = resolve({
                  kind: "centroid",
                  index: 0,
                  count: 2,
                });
                return stale.status === "stale" && stale.count === 1;
              },
            ],
            [
              "a missing element is stale and names the environment",
              (): boolean =>
                resolve({ element: "no-such-wall" }).reason ===
                'built environment "atelier" has no element "no-such-wall"',
            ],
            [
              "an element with no model carries no vertex",
              (): boolean =>
                resolve({ element: "shell", kind: "vertex" }).reason ===
                'element "shell" has no model, so it carries no "vertex" feature',
            ],
            [
              "an element with no model still has axes, because a transform has axes",
              (): boolean =>
                resolve({ element: "shell", kind: "axis", index: 1 }).status ===
                "resolved",
            ],
            [
              "a runtime model the design does not carry is stale",
              (): boolean =>
                resolve({ element: "floor-slab" }, externalModel(environment))
                  .reason ===
                'element "floor-slab" cites runtime model "slab", whose geometry this design does not carry',
            ],
            [
              "a part the model does not have is stale",
              (): boolean =>
                resolve({ part: "no-such-part" }).reason ===
                'model "wall" has no part "no-such-part"',
            ],
            [
              "a part with no drawn geometry has no centroid",
              (): boolean =>
                resolve(
                  { element: "floor-slab", kind: "centroid", index: 0 },
                  emptyGeometry(environment),
                ).reason ===
                'element "floor-slab" has no geometry, so it has no centroid',
            ],
            [
              "an axis a zero scale collapsed has no direction to point along",
              (): boolean =>
                resolve(
                  { element: "north-wall", kind: "axis", index: 0 },
                  collapsedWall(environment),
                ).reason ===
                'element "north-wall" axis 0 is collapsed by its own scale, so it has no direction',
            ],
          ]), {
            "a target authored against another count is stale though its index fits": true,
            "an index past the end is stale and says how many there are": true,
            "a fractional index is stale rather than truncated": true,
            "a negative index is stale": true,
            "an axis index outside 0..2, or between them, is stale": true,
            "an axis count that is not three is stale and reports the three": true,
            "a centroid index other than zero is stale": true,
            "a centroid count other than one is stale and reports the one": true,
            "a missing element is stale and names the environment": true,
            "an element with no model carries no vertex": true,
            "an element with no model still has axes, because a transform has axes": true,
            "a runtime model the design does not carry is stale": true,
            "a part the model does not have is stale": true,
            "a part with no drawn geometry has no centroid": true,
            "an axis a zero scale collapsed has no direction to point along": true,
          }, "every way a target can stop addressing the design is reported, not guessed");
    }

    // 6. A stale end makes the dimension stale, from either side.
    const broken: IAutoMovieDrawing =
      AutoMovieEngineDrawing.deriveAutoMovieDrawing({
        environment,
        view: drawingView({
          id: "broken",
          dimensions: [
            {
              id: "left-end-gone",
              from: feature({ element: "no-such-wall" }),
              to: feature({ kind: "vertex", index: 4 }),
              measure: "world",
            },
            {
              id: "right-end-gone",
              from: feature({ kind: "vertex", index: 0 }),
              to: feature({ element: "no-such-wall" }),
              measure: "page",
            },
          ],
          annotations: [
            {
              id: "note-gone",
              text: "this one lost its wall",
              target: feature({ element: "no-such-wall", kind: "centroid" }),
            },
          ],
        }),
      });
    assert.deepEqual(broken.dimensions.map(
        (
          dimension: IAutoMovieDrawingDimension,
        ): (string | number | IAutoMovieDrawingPoint | null)[] => [
          dimension.id,
          dimension.status,
          dimension.from,
          dimension.to,
          dimension.value,
          dimension.reason,
        ],
      ), [
        [
          "left-end-gone",
          "stale",
          null,
          null,
          null,
          'built environment "atelier" has no element "no-such-wall"',
        ],
        [
          "right-end-gone",
          "stale",
          null,
          null,
          null,
          'built environment "atelier" has no element "no-such-wall"',
        ],
      ], "a stale end at either side makes the whole dimension stale with its reason");
    assert.deepEqual(broken.annotations, [
        {
          id: "note-gone",
          text: "this one lost its wall",
          status: "stale",
          at: null,
          reason: 'built environment "atelier" has no element "no-such-wall"',
        },
      ], "a note whose target is gone is stale rather than left at its last place");

    // 7. Existing part-order and welded-edge cases retain their original inputs.
    {
        // 7. Canonical order is a property of the geometry, not of the file.
        const forward: IAutoMovieBuiltEnvironment = twoPartWall(environment, false);
        const reversed: IAutoMovieBuiltEnvironment = twoPartWall(environment, true);
        assert.ok(test12ValuesClose(
            [3, 7, 11, 15].map(
              (index: number): IAutoMovieVector3 | null =>
                resolve({ kind: "vertex", index }, reversed).point,
            ),
            [3, 7, 11, 15].map(
              (index: number): IAutoMovieVector3 | null =>
                resolve({ kind: "vertex", index }, forward).point,
            ),
          ), "reordering model parts preserves the four selected pinned corners");
        assert.deepEqual(resolve({ kind: "vertex", index: 0 }, reversed).count, 16, "the two parts contribute sixteen distinct welded corners");
        assert.deepEqual([
            resolve(
              { element: "floor-slab", kind: "vertex" },
              sliverSlab(environment),
            ).count,
            resolve({ element: "floor-slab", kind: "edge" }, sliverSlab(environment))
              .count,
          ], [2, 1], "an edge whose two ends weld onto one corner is not an edge");
    }

    // 8. What the sheet sized, and what it could not.
    assert.deepEqual([
        before.gaps.find(
          (gap: IAutoMovieDrawingGap): boolean =>
            gap.subject === "note-text-extent",
        )?.status,
        // Every note on this one is stale, so no text was set and there is no
        // unmeasured run of glyphs to declare.
        broken.gaps.some(
          (gap: IAutoMovieDrawingGap): boolean =>
            gap.subject === "note-text-extent",
        ),
      ], ["unsupported", false], "a sheet with a note says it sized the anchor and not the lettering");

    // 9-10. Existing digest and duplicate-id cases run after note-extent checks.
    {
        // 9. Selected endpoint and text-boundary changes distinguish these digests.
        function facade(
          overrides: Partial<Parameters<typeof drawingView>[0]>,
        ): ReturnType<typeof AutoMovieEngineDrawing.deriveAutoMovieDrawing> {
          return AutoMovieEngineDrawing.deriveAutoMovieDrawing({
            environment,
            view: drawingView({
              id: "facade",
              projection: "elevation",
              origin: { x: 0, y: 0, z: 0 },
              direction: { x: 0, y: 0, z: 1 },
              up: { x: 0, y: 1, z: 0 },
              ...overrides,
            }),
          });
        }
        const footLength: IAutoMovieDrawing = facade({
          dimensions: [
            {
              id: "run",
              from: feature({ kind: "vertex", index: 0 }),
              to: feature({ kind: "vertex", index: 4 }),
              measure: "world",
            },
          ],
        });
        const headLength: IAutoMovieDrawing = facade({
          dimensions: [
            {
              id: "run",
              from: feature({ kind: "vertex", index: 2 }),
              to: feature({ kind: "vertex", index: 6 }),
              measure: "world",
            },
          ],
        });
        const splitBefore: IAutoMovieDrawing = facade({
          annotations: [
            { id: "a", text: "b|c", target: feature({ kind: "vertex", index: 0 }) },
          ],
        });
        const splitAfter: IAutoMovieDrawing = facade({
          annotations: [
            { id: "a|b", text: "c", target: feature({ kind: "vertex", index: 0 }) },
          ],
        });
        assert.ok(test12ValuesClose(
            [
              // The foot and the head of the wall are both 6 m long, so the two
              // dimensions agree on id, measure, status and value and differ only in
              // the page points they stand between.
              footLength.dimensions[0]!.value,
              headLength.dimensions[0]!.value,
              nclose(
                footLength.dimensions[0]!.from!.y,
                headLength.dimensions[0]!.from!.y,
                0,
              ),
              footLength.digest === headLength.digest,
              splitBefore.digest === splitAfter.digest,
            ],
            [6, 6, false, false, false],
          ), "the selected endpoint and text-boundary changes give different digests");
        // 10. Ids address entries, so one view cannot spend an id twice.
        const twice: (
          overrides: Partial<Parameters<typeof drawingView>[0]>,
        ) => () => unknown =
          (overrides: Partial<Parameters<typeof drawingView>[0]>): (() => unknown) =>
          (): IAutoMovieDrawing =>
            AutoMovieEngineDrawing.deriveAutoMovieDrawing({
              environment,
              view: drawingView({ id: "twice", ...overrides }),
            });
        const spec: {
          from: IAutoMovieDrawingFeature;
          to: IAutoMovieDrawingFeature;
          measure: "world";
        } = {
          from: feature({ kind: "vertex", index: 0 }),
          to: feature({ kind: "vertex", index: 4 }),
          measure: "world" as const,
        };
        const note: { text: string; target: IAutoMovieDrawingFeature } = {
          text: "repeated",
          target: feature({ kind: "vertex", index: 0 }),
        };
        assert.deepEqual(namedFacts([
            [
              "two dimensions with one id",
              (): boolean =>
                throwsError(
                  twice({
                    dimensions: [
                      { id: "span", ...spec },
                      { id: "span", ...spec },
                    ],
                  }),
                  'drawing view "twice" declares dimension "span" more than once',
                ),
            ],
            [
              "two notes with one id",
              (): boolean =>
                throwsError(
                  twice({
                    annotations: [
                      { id: "tag", ...note },
                      { id: "tag", ...note },
                    ],
                  }),
                  'drawing view "twice" declares annotation "tag" more than once',
                ),
            ],
            [
              "a dimension and a note may share an id",
              (): boolean =>
                !throwsError(
                  twice({
                    dimensions: [{ id: "shared", ...spec }],
                    annotations: [{ id: "shared", ...note }],
                  }),
                ),
            ],
          ]), {
            "two dimensions with one id": true,
            "two notes with one id": true,
            "a dimension and a note may share an id": true,
          }, "a repeated dimension or note id is refused by name");
    }
  });
});

describe("AutoMovieEngineDrawing opening schedule", (): void => {
  function byText(left: string, right: string): number {
    return left < right ? -1 : left > right ? 1 : 0;
  }

  /** The same design with the front door's own void removed. */
  function withoutDoorProfile(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      openings: environment.openings.map(
        (opening: IAutoMovieBuiltOpening): IAutoMovieBuiltOpening =>
          opening.id === "front-door"
            ? {
                id: opening.id,
                kind: opening.kind,
                boundary: opening.boundary,
                fill: opening.fill,
              }
            : opening,
      ),
    };
  }

  /** The same design with the leaf's geometry owned by the builder. */
  function externalLeaf(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      models: environment.models.filter(
        (model: IAutoMovieModel): boolean => model.id !== "leaf",
      ),
      modelReferences: ["leaf"],
    };
  }

  /** The same design with the leaf carrying vertices and no triangle. */
  function emptyLeaf(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      models: environment.models.map((model: IAutoMovieModel): IAutoMovieModel =>
        model.id === "leaf"
          ? {
              ...model,
              parts: [
                {
                  ...model.parts[0]!,
                  geometry: {
                    type: "mesh" as const,
                    mesh: {
                      positions: [0, 0, 0, 1, 0, 0, 0, 0, 1],
                      normals: null,
                      uvs: null,
                      indices: [],
                      skin: null,
                    },
                  },
                },
              ],
            }
          : model,
      ),
    };
  }

  /** The same design plus `count` identical openings of one new kind. */
  function manyPorts(
    environment: IAutoMovieBuiltEnvironment,
    count: number,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      openings: [
        ...environment.openings,
        ...Array.from(
          { length: count },
          (
            _: unknown,
            index: number,
          ): { id: string; kind: string; boundary: string; fill: null } => ({
            id: `port-${String(index).padStart(2, "0")}`,
            kind: "port",
            boundary: "north",
            fill: null,
          }),
        ),
      ],
    };
  }

  /**
   * A door schedule is the plan counted, so the two cannot disagree about how
   * many doors the building has.
   *
   * Every size below is hand arithmetic over the fixture's own voids: the front
   * door's outline is 0.9 x 2.1 and its area is 1.89 m2; the oculus is two
   * half-turn arcs of chord 0.6, so it is a circle of radius 0.3 whose extent is
   * 0.6 either way and whose area is 0.09 pi. The oculus is also the case that
   * distinguishes a measurement from a drawing: its drafted outline is chords,
   * and its separately measured area uses the circle formula on the drawing
   * grid.
   *
   * Scenarios:
   *
   * 1. The schedule's total is the design's own opening count, and the row counts
   *    sum to it; the same openings appear on the plan by the same ids.
   * 2. A void authored on a boundary face is scheduled as `profile`; a filling
   *    element standing in for one is `fill` and is labelled as the leaf it is;
   *    neither present is `unmeasured` with `null` sizes and a declared gap.
   * 3. Type marks are assigned from the canonical order, per kind, and are stable
   *    across runs of the same design; a type row whose members stand on
   *    different boundaries is placed by its first member by id, whatever order
   *    the design listed them in.
   * 4. A type with more occurrences than the bound names the bound's worth and
   *    counts the rest.
   * 5. Connectors are scheduled by the section that governs them: the stated
   *    constant pair, or the narrowest and lowest sampled section.
   * 6. An opening's exact area and its drafted chord outline are different
   *    computations, and the drawing says the arcs are chorded.
   * 7. Clockwise and counter-clockwise square faces yield twelve triangles; selected
   *    face points, polygon triangle counts and the concave L's area are checked
   *    without proving manifold closure or full triangle placement.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Schedules the atelier openings and compares full literal type rows, counts, membership bounds, canonical marks and representative locations; observes profile/fill/unmeasured fallbacks, connector rows and gaps, public opening geometry and face triangulation.
   * @evidence contracts/development/testing.md#independent-expectations Authored front-door dimensions give 0.9 by 2.1 and 1.89 area; the oculus's two half turns give diameter 0.6 and pi times 0.09. Literal mark/order tables, 11 ports with eight retained/three omitted, sampled connector minima, translated face points and L area five anchor selected results without product-generated expected values.
   * @evidence contracts/development/common.md#meaningful-documentation Compares opening rows, marks and counts for profile, fill and unmeasured inputs. Exercises bounded member lists, connector minima, exact arc area versus chorded drafting, and triangulation of convex and concave openings.
   */
  test("A door schedule is the plan counted, so the two cannot disagree about how many doors the building has", (): void => {
    const environment: IAutoMovieBuiltEnvironment = drawingEnvironment();
    const schedule: IAutoMovieDrawingSchedule =
      readDrawingSchedule({
        environment,
        subject: "opening",
      });

    // 1. The schedule and the model count the same things.
    assert.deepEqual([
        schedule.version,
        schedule.protocol,
        schedule.environment,
        schedule.subject,
        schedule.total,
        schedule.rows.reduce(
          (sum: number, row: IAutoMovieDrawingScheduleRow): number =>
            sum + row.count,
          0,
        ),
        environment.openings.length,
      ], [1, "automovie.drawing-schedule.v1", "atelier", "opening", 3, 3, 3], "the schedule totals the design's own openings and its rows sum to that");
    assert.deepEqual(AutoMovieEngineDrawing.deriveAutoMovieDrawing({
        environment,
        view: drawingView(),
      })
        .openings.map(
          (mark: IAutoMovieDrawingOpeningMark): string => mark.opening,
        )
        .sort(byText), schedule.rows
        .flatMap((row: IAutoMovieDrawingScheduleRow): string[] => row.members)
        .sort(byText), "the plan marks exactly the openings the schedule lists");

    // 2-3. Basis, sizes and marks.
    assert.ok(test12ValuesClose(schedule.rows, [
        {
          mark: "door-01",
          kind: "door",
          model: "leaf",
          width: 0.9,
          height: 2.1,
          count: 1,
          members: ["front-door"],
          omittedMembers: 0,
          basis: "profile",
          place: {
            kind: "opening",
            building: "unit-a",
            boundary: "north",
            separates: ["hall"],
          },
        },
        {
          mark: "vent-01",
          kind: "vent",
          model: null,
          width: null,
          height: null,
          count: 1,
          members: ["vent"],
          omittedMembers: 0,
          basis: "unmeasured",
          place: {
            kind: "opening",
            building: "unit-a",
            boundary: "north",
            separates: ["hall"],
          },
        },
        {
          mark: "window-01",
          kind: "window",
          model: null,
          width: 0.6,
          height: 0.6,
          count: 1,
          members: ["oculus"],
          omittedMembers: 0,
          basis: "profile",
          place: {
            kind: "opening",
            building: "unit-a",
            boundary: "north",
            separates: ["hall"],
          },
        },
      ]), "each type is scheduled at the size the design proves, and says which");
    assert.ok(test12ValuesClose(
        readDrawingSchedule({
          environment: withoutDoorProfile(environment),
          subject: "opening",
        }).rows.find(
          (row: IAutoMovieDrawingScheduleRow): boolean => row.kind === "door",
        ),
        {
          mark: "door-01",
          kind: "door",
          model: "leaf",
          // The leaf is 0.9 x 2.1 x 0.05, so its widest horizontal extent is its
          // own 0.9 and its height is its own 2.1 — the leaf, not the hole.
          width: 0.9,
          height: 2.1,
          count: 1,
          members: ["front-door"],
          omittedMembers: 0,
          basis: "fill",
          place: {
            kind: "opening",
            building: "unit-a",
            boundary: "north",
            separates: ["hall"],
          },
        },
      ), "an opening with no void is scheduled from its leaf, and labelled as the leaf");
    assert.deepEqual(schedule.gaps.map((gap: IAutoMovieDrawingGap): string[] => [
        gap.subject,
        gap.status,
      ]), [
        ["opening-geometry", "not-run"],
        // `opening-location` used to sit here, saying the place had to be read
        // from the design. The row reads it from the design now, so the gap is
        // gone rather than relabelled.
        ["opening-performance", "unsupported"],
      ], "the schedule declares what it could not measure and what it never models");
    assert.ok(test12ValuesClose(
        readDrawingSchedule({
          environment: withoutDoorProfile(externalLeaf(environment)),
          subject: "opening",
        }).rows.find(
          (row: IAutoMovieDrawingScheduleRow): boolean => row.kind === "door",
        ),
        {
          mark: "door-01",
          kind: "door",
          model: "leaf",
          width: null,
          height: null,
          count: 1,
          members: ["front-door"],
          omittedMembers: 0,
          basis: "unmeasured",
          place: {
            kind: "opening",
            building: "unit-a",
            boundary: "north",
            separates: ["hall"],
          },
        },
      ), "a leaf whose model the design does not carry leaves its type unmeasured");
    assert.deepEqual(readDrawingSchedule({
        environment: withoutDoorProfile(emptyLeaf(environment)),
        subject: "opening",
      }).rows.find(
        (row: IAutoMovieDrawingScheduleRow): boolean => row.kind === "door",
      )?.basis, "unmeasured", "a leaf that draws nothing leaves its type unmeasured rather than zero-sized");

    // 4. The bound.
    const many: IAutoMovieBuiltEnvironment = manyPorts(environment, 11);
    const bounded: IAutoMovieDrawingScheduleRow =
      readDrawingSchedule({
        environment: many,
        subject: "opening",
      }).rows.find(
        (row: IAutoMovieDrawingScheduleRow): boolean => row.kind === "port",
      )!;
    assert.deepEqual([
        bounded.count,
        bounded.members.length,
        bounded.omittedMembers,
        bounded.members[0],
      ], [11, 8, 3, "port-00"], "a type with more occurrences than the bound names some and counts the rest");
    const varied: IAutoMovieDrawingSchedule =
      readDrawingSchedule({
        environment: withDrawingOpeningTypes(environment),
        subject: "opening",
      });
    assert.ok(test12ValuesClose(
        varied.rows
          .filter(
            (row: IAutoMovieDrawingScheduleRow): boolean => row.kind === "door",
          )
          .map(
            (row: IAutoMovieDrawingScheduleRow): (string | number | null)[] => [
              row.mark,
              row.model,
              row.width,
              row.height,
              row.basis,
            ],
          ),
        // Ordered by model, then width, then height, then basis: the leaf-backed
        // pair first because "leaf" precedes an absent model, the measured pair
        // split by where each size came from, then the model-less voids by size.
        [
          ["door-01", "leaf", 0.9, 2.1, "fill"],
          ["door-02", "leaf", 0.9, 2.1, "profile"],
          ["door-03", null, 0.8, 2.1, "profile"],
          ["door-04", null, 1, 2.1, "profile"],
          ["door-05", null, 1, 2.4, "profile"],
        ],
      ), "types of one kind are marked in the canonical order the schedule declares");
    assert.ok(test12ValuesClose(
        varied.rows
          .filter(
            (row: IAutoMovieDrawingScheduleRow): boolean => row.kind === "vent",
          )
          .map(
            (row: IAutoMovieDrawingScheduleRow): (string | number | null)[] => [
              row.mark,
              row.width,
              row.basis,
            ],
          ),
        [
          ["vent-01", null, "unmeasured"],
          ["vent-02", 0.5, "profile"],
        ],
      ), "an unmeasured type is ordered before a measured one of the same kind");
    assert.deepEqual([
        varied.total,
        varied.rows.reduce(
          (sum: number, row: IAutoMovieDrawingScheduleRow): number =>
            sum + row.count,
          0,
        ),
      ], [8, 8], "the total still counts every opening the design declares");
    const reversed: IAutoMovieBuiltEnvironment =
      withDrawingOpeningTypes(environment);
    assert.deepEqual(readDrawingSchedule({
        environment: { ...reversed, openings: [...reversed.openings].reverse() },
        subject: "opening",
      }).digest, varied.digest, "the order the design authored its openings in does not reach the schedule");
    // Two unmeasured vents are one type row whose members stand on different
    // boundaries, so the row's place must come from its first member by id and
    // not from whichever member the design happened to list first.
    const spread: IAutoMovieBuiltEnvironment = {
      ...environment,
      openings: [
        ...environment.openings,
        { id: "vent-b", kind: "vent", boundary: "parapet", fill: null },
      ],
    };
    function spreadVents(
      openings: IAutoMovieBuiltEnvironment["openings"],
    ): IAutoMovieDrawingSchedule {
      return readDrawingSchedule({
        environment: { ...spread, openings },
        subject: "opening",
      });
    }
    assert.deepEqual([spread.openings, [...spread.openings].reverse()].map(
        (
          openings: IAutoMovieBuiltOpening[],
        ): (string | boolean | string[] | null)[] => {
          const scheduled: IAutoMovieDrawingSchedule = spreadVents(openings);
          const vents: IAutoMovieDrawingScheduleRow = scheduled.rows.find(
            (row: IAutoMovieDrawingScheduleRow): boolean => row.kind === "vent",
          )!;
          return [
            vents.members,
            vents.place?.kind === "opening" ? vents.place.boundary : null,
            scheduled.digest === spreadVents(spread.openings).digest,
          ];
        },
      ), [
        [["vent", "vent-b"], "north", true],
        [["vent", "vent-b"], "north", true],
      ], "a type row stands where its first member by id stands, in any authored order");
    assert.deepEqual(readDrawingSchedule({
        environment: drawingEnvironment(),
        subject: "opening",
      }).digest, schedule.digest, "the same design schedules the same digest twice");

    // 5-7. Existing connector and geometry cases retain their original order.
    {
        // 5. Connectors.
        const connectors: IAutoMovieDrawingSchedule =
          readDrawingSchedule({
            environment,
            subject: "connector",
          });
        assert.ok(test12ValuesClose(
            [connectors.total, connectors.rows],
            [
              2,
              [
                {
                  mark: "ramp-01",
                  kind: "ramp",
                  model: null,
                  // Sampled 1.5 and 1.2 wide, 2.2 and 2.4 clear: the narrowest and the
                  // lowest are what the ramp is actually limited by.
                  width: 1.2,
                  height: 2.2,
                  count: 1,
                  members: ["service-ramp"],
                  omittedMembers: 0,
                  basis: "profile",
                  place: {
                    kind: "connector",
                    building: "unit-a",
                    stops: ["hall", "roof-deck"],
                  },
                },
                {
                  mark: "stair-01",
                  kind: "stair",
                  model: null,
                  width: 1.2,
                  height: 2.1,
                  count: 1,
                  members: ["roof-stair"],
                  omittedMembers: 0,
                  basis: "profile",
                  place: {
                    kind: "connector",
                    building: "unit-a",
                    stops: ["hall", "roof-deck"],
                  },
                },
              ],
            ],
          ), "a connector is scheduled at the section that governs it");
        assert.deepEqual(connectors.gaps.map((gap: IAutoMovieDrawingGap): string[] => [
            gap.subject,
            gap.status,
          ]), [
            // `connector-location` used to sit here. A connector row now states the
            // regions its declared stops stand in, so there is no gap to declare.
            ["traversal-performance", "unsupported"],
          ], "a connector schedule refuses to read a scheduled stair as a climbable one");
        // 6-7. Void and face geometry.
        const door: IAutoMovieOpeningProfile = environment.openings[0]!.profile!;
        const oculus: IAutoMovieOpeningProfile = environment.openings[1]!.profile!;
        assert.deepEqual(namedFacts([
            [
              "a rectangular void is 0.9 by 2.1 and 1.89 square metres",
              (): boolean =>
                nclose(
                  AutoMovieEngineDrawing.autoMovieOpeningExtent(door).width,
                  0.9,
                  0,
                ) &&
                nclose(
                  AutoMovieEngineDrawing.autoMovieOpeningExtent(door).height,
                  2.1,
                  0,
                ) &&
                nclose(AutoMovieEngineDrawing.autoMovieOpeningArea(door), 1.89, 0),
            ],
            [
              "a circular void of radius 0.3 is 0.6 across and pi times 0.09 in area",
              (): boolean =>
                nclose(
                  AutoMovieEngineDrawing.autoMovieOpeningExtent(oculus).width,
                  0.6,
                  0,
                ) &&
                nclose(
                  AutoMovieEngineDrawing.autoMovieOpeningArea(oculus),
                  Math.PI * 0.09,
                ),
            ],
            [
              "a rectangle is drafted through its own four corners and no more",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieOpeningOutlinePoints(door).length ===
                4,
            ],
            [
              "a half-turn arc is drafted as sixteen chords at the fixed density",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieOpeningOutlinePoints(oculus)
                  .length === 32,
            ],
            [
              "the first arc leans to the left of its own edge, as the hull does",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieOpeningOutlinePoints(oculus)
                  .slice(1, 16)
                  .every(
                    (point: IAutoMoviePlanarPoint): boolean =>
                      point.y > 2 && !nclose(point.y, 2),
                  ),
            ],
            [
              "an arc too shallow to need a chord is drafted as its own endpoints",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieOpeningOutlinePoints({
                  outline: [
                    { x: 0, y: 0 },
                    { x: 1, y: 0 },
                    { x: 1, y: 1 },
                  ],
                  bulges: [0.02, 0, 0],
                }).length === 3,
            ],
            [
              "a zero-length edge carries no arc at all",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieOpeningOutlinePoints({
                  outline: [
                    { x: 0, y: 0 },
                    { x: 0, y: 0 },
                    { x: 1, y: 1 },
                  ],
                  bulges: [1, 0, 0],
                }).length === 3,
            ],
            [
              "a profile that states no bulge and one that states only zeros are straight",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieOpeningHasArc(door) === false &&
                AutoMovieEngineDrawing.autoMovieOpeningHasArc({
                  ...door,
                  bulges: [0, 0, 0, 0],
                }) === false &&
                AutoMovieEngineDrawing.autoMovieOpeningHasArc(oculus) === true,
            ],
            [
              "an inward left bulge encloses less than the chord's own polygon",
              (): boolean => {
                const area: number = AutoMovieEngineDrawing.autoMovieOpeningArea({
                  outline: [
                    { x: 0, y: 0 },
                    { x: 1, y: 0 },
                    { x: 1, y: 1 },
                    { x: 0, y: 1 },
                  ],
                  bulges: [0.5, 0, 0, 0],
                });
                return area < 1 && !nclose(area, 1);
              },
            ],
            [
              "a leaf lying on its side is described as the wide, thin thing it is",
              (): boolean =>
                nclose(
                  AutoMovieEngineDrawing.autoMovieOpeningFillExtent([
                    { x: 0, y: 0, z: 0 },
                    { x: 2, y: 0.1, z: 0.5 },
                  ]).width,
                  2,
                  0,
                ) &&
                nclose(
                  AutoMovieEngineDrawing.autoMovieOpeningFillExtent([
                    { x: 0, y: 0, z: 0 },
                    { x: 2, y: 0.1, z: 0.5 },
                  ]).height,
                  0.1,
                  0,
                ),
            ],
          ]), {
            "a rectangular void is 0.9 by 2.1 and 1.89 square metres": true,
            "a circular void of radius 0.3 is 0.6 across and pi times 0.09 in area": true,
            "a rectangle is drafted through its own four corners and no more": true,
            "a half-turn arc is drafted as sixteen chords at the fixed density": true,
            "the first arc leans to the left of its own edge, as the hull does": true,
            "an arc too shallow to need a chord is drafted as its own endpoints": true,
            "a zero-length edge carries no arc at all": true,
            "a profile that states no bulge and one that states only zeros are straight": true,
            "an inward left bulge encloses less than the chord's own polygon": true,
            "a leaf lying on its side is described as the wide, thin thing it is": true,
          }, "a void is measured from its arcs and drafted from its chords");
        assert.deepEqual(AutoMovieEngineDrawing.deriveAutoMovieDrawing({
            environment,
            view: drawingView(),
          }).gaps.find(
            (gap: IAutoMovieDrawingGap): boolean => gap.subject === "curved-linework",
          )?.status, "unsupported", "a drawing with an arced void says its linework is chorded");
        const square: { x: number; y: number }[] = [
          { x: 0, y: 0 },
          { x: 2, y: 0 },
          { x: 2, y: 2 },
          { x: 0, y: 2 },
        ];
        assert.deepEqual(namedFacts([
            [
              "a counter-clockwise square and its clockwise twin each yield twelve triangles",
              (): boolean => {
                const forward: IAutoMovieDrawingTriangle[] =
                  AutoMovieEngineDrawing.autoMovieBoundaryShellTriangles({
                    origin: { x: 0, y: 0, z: 0 },
                    rotation: { x: 0, y: 0, z: 0, w: 1 },
                    outline: square,
                    thickness: 0.5,
                  });
                const reversed: IAutoMovieDrawingTriangle[] =
                  AutoMovieEngineDrawing.autoMovieBoundaryShellTriangles({
                    origin: { x: 0, y: 0, z: 0 },
                    rotation: { x: 0, y: 0, z: 0, w: 1 },
                    outline: [...square].reverse(),
                    thickness: 0.5,
                  });
                // Four side quads of two triangles, plus two caps of two each.
                return forward.length === 12 && reversed.length === 12;
              },
            ],
            [
              "a face point walks the frame's own outward normal by the depth asked for",
              (): boolean =>
                vclose(
                  AutoMovieEngineDrawing.autoMovieBoundaryFacePoint(
                    {
                      origin: { x: 1, y: 2, z: 3 },
                      rotation: { x: 0, y: 0, z: 0, w: 1 },
                      outline: square,
                      thickness: 0.5,
                    },
                    { x: 0.25, y: 0.5 },
                  ),
                  { x: 1.25, y: 2.5, z: 3 },
                ) &&
                vclose(
                  AutoMovieEngineDrawing.autoMovieBoundaryFacePoint(
                    {
                      origin: { x: 1, y: 2, z: 3 },
                      rotation: { x: 0, y: 0, z: 0, w: 1 },
                      outline: square,
                      thickness: 0.5,
                    },
                    { x: 0.25, y: 0.5 },
                    0.5,
                  ),
                  { x: 1.25, y: 2.5, z: 3.5 },
                ),
            ],
            [
              "a triangle is already a triangulation",
              (): boolean =>
                drawnTriangles([
                  { x: 0, y: 0 },
                  { x: 1, y: 0 },
                  { x: 0, y: 1 },
                ]).length === 1,
            ],
            [
              "a square is two triangles",
              (): boolean =>
                drawnTriangles(square).length ===
                2,
            ],
            [
              "fewer than three corners is refused, not returned as an empty face",
              (): boolean =>
                drawingTriangulationRefused(
                  square.slice(0, 2),
                  "a polygon needs at least 3 corners to triangulate, but had 2",
                ),
            ],
            [
              "a concave outline yields four triangles with summed area five",
              (): boolean => {
                const ell: { x: number; y: number }[] = [
                  { x: 0, y: 0 },
                  { x: 3, y: 0 },
                  { x: 3, y: 1 },
                  { x: 1, y: 1 },
                  { x: 1, y: 3 },
                  { x: 0, y: 3 },
                ];
                const triangles: Array<[number, number, number]> =
                  drawnTriangles(ell);
                // Any simple polygon of n corners triangulates into n - 2 triangles,
                // and the summed area is the L's own 5 square metres. This does not
                // separately check overlap or containment of every triangle.
                const area: number = triangles.reduce(
                  (
                    sum: number,
                    [first, second, third]: [number, number, number],
                  ): number => {
                    const a: { x: number; y: number } = ell[first]!;
                    const b: { x: number; y: number } = ell[second]!;
                    const c: { x: number; y: number } = ell[third]!;
                    return (
                      sum +
                      Math.abs(
                        (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x),
                      ) /
                        2
                    );
                  },
                  0,
                );
                return triangles.length === 4 && nclose(area, 5);
              },
            ],
          ]), {
            "a counter-clockwise square and its clockwise twin each yield twelve triangles": true,
            "a face point walks the frame's own outward normal by the depth asked for": true,
            "a triangle is already a triangulation": true,
            "a square is two triangles": true,
            "fewer than three corners is refused, not returned as an empty face": true,
            "a concave outline yields four triangles with summed area five": true,
          }, "face and polygon probes match selected triangle counts, points and area");
    }
  });
});

describe("AutoMovieEngineDrawing.measureAutoMovieQuantities", (): void => {
  /** The same design with every opening removed. */
  function withoutOpenings(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return { ...environment, openings: [] };
  }

  /**
   * The same design with an extra logical space nothing closes.
   *
   * Four half-spaces bound its x and y and leave z running to the horizon, which
   * is a real authoring mistake and the one case a cross-section and a volume
   * both have to decline rather than answer.
   */
  function unboundedCell(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      spaces: [
        ...environment.spaces,
        {
          id: "open-air",
          kind: "void",
          parent: "site",
          cells: [
            {
              id: "open-cell",
              planes: [
                { normal: { x: 1, y: 0, z: 0 }, offset: 10 },
                { normal: { x: -1, y: 0, z: 0 }, offset: 0 },
                { normal: { x: 0, y: 1, z: 0 }, offset: 3 },
                { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
              ],
            },
          ],
        },
      ],
    };
  }

  /**
   * The design is measured, and every number says whether it can be believed.
   *
   * All of it is hand arithmetic over the fixture. The hall is 10 x 6 on plan, so
   * its floor is 60 m2 and its 3 m volume is 180 m3; the roof deck adds 10 x 0.5
   * x 6 = 30 m3; the stair route climbs 3 and runs 2 in one leg, so it is the
   * square root of 13 long; the ramp climbs 3 and runs 4, so it is exactly 5. The
   * door void is 0.9 x 2.1 = 1.89 m2 and the oculus is a circle of radius 0.3.
   *
   * The volume figure is the one that must not be read as exact. A logical space
   * is a union of convex cells and this is the sum of them, so the report says
   * `approximate` and carries a reason. Other findings' `exact` labels describe
   * report policy rather than exact-real arithmetic or measured physical truth.
   *
   * Scenarios:
   *
   * 1. Every subject is answered for, in the fixed order, at the fixture's own
   *    dimensions and units.
   * 2. Areas, lengths and counts are `exact`; a logical volume is `approximate` and
   *    carries an approximation reason where exact findings carry `null`.
   * 3. Contributors are bounded: what the bound leaves out is counted and summed,
   *    and the total still covers every owner.
   * 4. A subject with nothing to measure reports a zero over zero owners rather than
   *    vanishing from the report.
   * 5. Openings with no void, and cells no volume can be computed for, are gaps
   *    rather than omissions or zeros.
   * 6. A convex cell's volume is its own arithmetic: a box, a box with a corner cut
   *    off, a cell written with unnormalized normals, and a cell nothing bounds.
   * 7. A cell's cross-section has its expected area where the cut passes through it,
   *    empty where it does not, and reported as unbounded where the design never
   *    closed it.
   * 8. A malformed bound is refused at its own message.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs measureQuantities plus the existing cell volume/section probes, checking full subject/unit/value/basis rows, contributor ordering/truncation/reconciliation, approximation/gap policy, empty subjects, repeated digest and malformed-input refusal.
   * @evidence contracts/development/testing.md#independent-expectations Authored boxes give 60 floor area and 180+30 volume; a 0.9-by-2.1 void and radius-0.3 circle give opening area, while sqrt(13)+five gives route length on the six-decimal output grid. Literal counts/owner lists and box 24, clipped-cube 5/6 and section eight supply analytic expectations without product-calculated expected values.
   * @evidence contracts/development/common.md#meaningful-documentation Checks floor, volume, opening and route quantities for authored geometry. Exercises approximation labels, bounded contributors, empty subjects and missing geometry, plus bounded, empty and unbounded cell sections.
   */
  test("the design is measured, and every number says whether it can be believed", (): void => {
    const environment: IAutoMovieBuiltEnvironment = drawingEnvironment();
    const report: IAutoMovieQuantityReport =
      AutoMovieEngineDrawing.measureAutoMovieQuantities({
        environment,
      });
    function finding(subject: string): IAutoMovieQuantityFinding {
      return report.findings.find(
        (entry: IAutoMovieQuantityFinding): boolean => entry.subject === subject,
      )!;
    }

    // 1-2. Every subject, at the fixture's own dimensions.
    assert.deepEqual([report.version, report.protocol, report.environment], [1, "automovie.quantity.v1", "atelier"], "the report names its protocol and the environment it measured");
    assert.ok(test12ValuesClose(
        report.findings.map(
          (
            entry: IAutoMovieQuantityFinding,
          ): (
            | number
            | AutoMovieQuantitySubject
            | AutoMovieQuantityUnit
            | AutoMovieQuantityBasis
          )[] => [
            entry.subject,
            entry.unit,
            entry.total,
            entry.owners,
            entry.basis,
          ],
        ),
        [
          ["space-floor-area", "m2", 60, 1, "exact"],
          ["space-volume", "m3", 210, 2, "approximate"],
          // 0.9 x 2.1 plus a circle of radius 0.3.
          ["opening-area", "m2", 2.172743, 2, "exact"],
          // The square root of 13, plus a 3-4-5 ramp.
          ["connector-length", "m", 8.605551, 2, "exact"],
          ["element-count", "count", 6, 6, "exact"],
          ["opening-count", "count", 3, 3, "exact"],
          ["model-occurrence-count", "count", 5, 4, "exact"],
        ],
      ), "areas, lengths and counts are the fixture's own arithmetic");
    assert.ok(test12ValuesClose(
        [
          finding("space-volume").approximation !== null,
          finding("space-floor-area").approximation,
          finding("space-volume").contributors,
        ],
        [
          true,
          null,
          [
            { owner: "hall", value: 180 },
            { owner: "roof-deck", value: 30 },
          ],
        ],
      ), "a logical volume states an approximation where an exact area states none");
    assert.ok(test12ValuesClose(
        [
          finding("connector-length").contributors,
          finding("model-occurrence-count").contributors,
        ],
        [
          [
            { owner: "service-ramp", value: 5 },
            { owner: "roof-stair", value: 3.605551 },
          ],
          [
            { owner: "slab", value: 2 },
            { owner: "beam", value: 1 },
            { owner: "leaf", value: 1 },
            { owner: "wall", value: 1 },
          ],
        ],
      ), "owners are ordered by what they cost, then by their own id");
    assert.deepEqual(namedFacts([
        [
          "oculus",
          (): boolean =>
            nclose(
              finding("opening-area").contributors.find(
                (entry: IAutoMovieQuantityContributor): boolean =>
                  entry.owner === "oculus",
              )!.value,
              Math.PI * 0.09,
            ),
        ],
        [
          "frontDoor",
          (): boolean =>
            nclose(
              finding("opening-area").contributors.find(
                (entry: IAutoMovieQuantityContributor): boolean =>
                  entry.owner === "front-door",
              )!.value,
              1.89,
              0,
            ),
        ],
      ]), { oculus: true, frontDoor: true }, "the door and the oculus are measured from their own voids");

    // 3. The bound.
    const bounded: IAutoMovieQuantityFinding =
      AutoMovieEngineDrawing.measureAutoMovieQuantities({
        environment,
        maxContributors: 2,
      }).findings.find(
        (entry: IAutoMovieQuantityFinding): boolean =>
          entry.subject === "element-count",
      )!;
    assert.ok(test12ValuesClose(
        [
          bounded.total,
          bounded.owners,
          bounded.contributors.map(
            (entry: IAutoMovieQuantityContributor): string => entry.owner,
          ),
          bounded.omittedOwners,
          bounded.omittedValue,
        ],
        [6, 6, ["beam", "building"], 4, 4],
      ), "the bound names two owners, counts the other four, and still totals six");
    assert.ok(test12ValuesClose(
        report.findings.map((entry: IAutoMovieQuantityFinding): number[] => [
          entry.omittedOwners,
          entry.omittedValue,
        ]),
        [
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
        ],
      ), "the default bound leaves nothing out of a building this small");
    assert.deepEqual(AutoMovieEngineDrawing.measureAutoMovieQuantities({
        environment: drawingEnvironment(),
      }).digest, report.digest, "the same design measures the same digest twice");

    // 4. A subject with nothing to measure.
    const bare: IAutoMovieQuantityReport =
      AutoMovieEngineDrawing.measureAutoMovieQuantities({
        environment: withoutOpenings(environment),
      });
    assert.ok(test12ValuesClose(
        bare.findings
          .filter((entry: IAutoMovieQuantityFinding): boolean =>
            entry.subject.startsWith("opening-"),
          )
          .map(
            (
              entry: IAutoMovieQuantityFinding,
            ): (number | AutoMovieQuantitySubject)[] => [
              entry.subject,
              entry.total,
              entry.owners,
              entry.contributors.length,
            ],
          ),
        [
          ["opening-area", 0, 0, 0],
          ["opening-count", 0, 0, 0],
        ],
      ), "a design with no openings reports a zero over zero owners, not a hole");

    // 5. Gaps.
    assert.deepEqual(report.gaps.map((gap: IAutoMovieDrawingGap): string[] => [
        gap.subject,
        gap.status,
      ]), [
        ["developed-surface-area", "unsupported"],
        ["material-quantity", "unsupported"],
        ["opening-area", "not-run"],
        ["opening-deduction", "unsupported"],
        ["pattern-cut-waste", "unsupported"],
        ["surface-identity", "unsupported"],
      ], "the report names every take-off the design cannot support");
    assert.deepEqual(bare.gaps.some(
        (gap: IAutoMovieDrawingGap): boolean => gap.subject === "opening-area",
      ), false, "an opening-free design reports no opening-area gap");
    const unbounded: IAutoMovieQuantityReport =
      AutoMovieEngineDrawing.measureAutoMovieQuantities({
        environment: unboundedCell(environment),
      });
    assert.ok(test12ValuesClose(
        [
          unbounded.findings.find(
            (entry: IAutoMovieQuantityFinding): boolean =>
              entry.subject === "space-volume",
          )!.total,
          unbounded.gaps.find(
            (gap: IAutoMovieDrawingGap): boolean =>
              gap.subject === "unbounded-space-cell",
          )?.status,
        ],
        // The hall's 180 and the deck's 30 still measure; the open cell adds
        // nothing rather than adding a horizon.
        [210, "not-run"],
      ), "a cell nothing bounds contributes nothing and is reported as not run");

    // 6-7. Existing cell volume and cross-section cases remain sequential.
    {
        // 6. Cell volume.
        function box(
          min: [number, number, number],
          max: [number, number, number],
        ): IAutoMovieHalfSpacePlane[] {
          return drawingCell(
            "probe",
            { x: min[0], y: min[1], z: min[2] },
            { x: max[0], y: max[1], z: max[2] },
          ).planes;
        }
        assert.deepEqual(namedFacts([
            [
              "a 2 by 3 by 4 box is 24 cubic metres",
              (): boolean =>
                nclose(
                  AutoMovieEngineDrawing.autoMovieDrawingCellVolume(
                    box([0, 0, 0], [2, 3, 4]),
                  )!,
                  24,
                ),
            ],
            [
              "the same box written with unnormalized normals is the same volume",
              (): boolean =>
                nclose(
                  AutoMovieEngineDrawing.autoMovieDrawingCellVolume(
                    box([0, 0, 0], [2, 3, 4]).map(
                      (
                        plane: IAutoMovieHalfSpacePlane,
                      ): {
                        normal: { x: number; y: number; z: number };
                        offset: number;
                      } => ({
                        normal: {
                          x: plane.normal.x * 5,
                          y: plane.normal.y * 5,
                          z: plane.normal.z * 5,
                        },
                        offset: plane.offset * 5,
                      }),
                    ),
                  )!,
                  24,
                ),
            ],
            [
              "a repeated face is redundant, not a second face",
              (): boolean =>
                nclose(
                  AutoMovieEngineDrawing.autoMovieDrawingCellVolume([
                    ...box([0, 0, 0], [2, 3, 4]),
                    { normal: { x: 1, y: 0, z: 0 }, offset: 2 },
                  ])!,
                  24,
                ),
            ],
            [
              "a plane touching only one edge bounds no face and adds no cone",
              (): boolean =>
                nclose(
                  AutoMovieEngineDrawing.autoMovieDrawingCellVolume([
                    ...box([0, 0, 0], [2, 2, 2]),
                    // Through the whole x = 2, y = 2 edge and nothing else.
                    { normal: { x: 1, y: 1, z: 0 }, offset: 4 },
                  ])!,
                  8,
                ),
            ],
            [
              "a corner cut off a unit cube removes exactly a sixth of it",
              (): boolean =>
                nclose(
                  AutoMovieEngineDrawing.autoMovieDrawingCellVolume([
                    ...box([0, 0, 0], [1, 1, 1]),
                    // x + y + z <= 2 slices the corner at (1, 1, 1); the piece it
                    // removes is a tetrahedron of legs 1, so 1/6 of a cubic metre.
                    { normal: { x: 1, y: 1, z: 1 }, offset: 2 },
                  ])!,
                  1 - 1 / 6,
                ),
            ],
            [
              "a column open at one end reports no volume rather than a confident zero",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieDrawingCellVolume([
                  { normal: { x: 1, y: 0, z: 0 }, offset: 1 },
                  { normal: { x: -1, y: 0, z: 0 }, offset: 0 },
                  { normal: { x: 0, y: 0, z: 1 }, offset: 1 },
                  { normal: { x: 0, y: 0, z: -1 }, offset: 0 },
                  // Bounded on four sides and open upward: four corners exist, so a
                  // vertex count alone would let it through.
                  { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
                ]) === null,
            ],
            [
              "a wedge capped twice and open below reports no volume either",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieDrawingCellVolume([
                  { normal: { x: 1, y: 0, z: 0 }, offset: 1 },
                  { normal: { x: -1, y: 0, z: 0 }, offset: 1 },
                  { normal: { x: 0, y: 0, z: 1 }, offset: 1 },
                  { normal: { x: 0, y: 0, z: -1 }, offset: 0 },
                  // Two capping planes meeting in a ridge give six non-coplanar
                  // corners, and the solid still runs off downward.
                  { normal: { x: -1, y: 1, z: 0 }, offset: 5 },
                  { normal: { x: 1, y: 1, z: 0 }, offset: 5 },
                ]) === null,
            ],
            [
              "four parallel planes bound no solid and report none",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieDrawingCellVolume([
                  { normal: { x: 1, y: 0, z: 0 }, offset: 1 },
                  { normal: { x: 1, y: 0, z: 0 }, offset: 2 },
                  { normal: { x: 1, y: 0, z: 0 }, offset: 3 },
                  { normal: { x: 1, y: 0, z: 0 }, offset: 4 },
                ]) === null,
            ],
            [
              "a polygon of fewer than three points encloses nothing",
              (): boolean =>
                nclose(
                  AutoMovieEngineDrawing.autoMovieDrawingPolygonArea([
                    { x: 0, y: 0 },
                    { x: 1, y: 1 },
                  ]),
                  0,
                  0,
                ),
            ],
          ]), {
            "a 2 by 3 by 4 box is 24 cubic metres": true,
            "the same box written with unnormalized normals is the same volume": true,
            "a repeated face is redundant, not a second face": true,
            "a plane touching only one edge bounds no face and adds no cone": true,
            "a corner cut off a unit cube removes exactly a sixth of it": true,
            "a column open at one end reports no volume rather than a confident zero": true,
            "a wedge capped twice and open below reports no volume either": true,
            "four parallel planes bound no solid and report none": true,
            "a polygon of fewer than three points encloses nothing": true,
          }, "a convex cell's volume is the volume of the solid it bounds");
        // 7. Cross-sections.
        const frame: IAutoMovieDrawingFrame =
          AutoMovieEngineDrawing.autoMovieDrawingFrame(drawingView());
        assert.deepEqual(namedFacts([
            [
              "a box the cut passes through sections at its own plan extent",
              (): boolean => {
                const section: {
                  polygon: IAutoMovieDrawingPoint[];
                  bounded: boolean;
                } = AutoMovieEngineDrawing.autoMovieDrawingCellSection(
                  frame,
                  box([0, 0, 0], [2, 3, 4]),
                );
                return (
                  section.bounded === true &&
                  nclose(
                    AutoMovieEngineDrawing.autoMovieDrawingPolygonArea(
                      section.polygon,
                    ),
                    8,
                  )
                );
              },
            ],
            [
              "a box wholly above the cut sections to nothing",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieDrawingCellSection(
                  frame,
                  box([0, 2, 0], [2, 3, 4]),
                ).polygon.length === 0,
            ],
            [
              "a cell whose own half-spaces contradict sections to nothing",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieDrawingCellSection(frame, [
                  { normal: { x: 1, y: 0, z: 0 }, offset: 1 },
                  { normal: { x: -1, y: 0, z: 0 }, offset: -5 },
                  { normal: { x: 0, y: 1, z: 0 }, offset: 3 },
                  { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
                ]).polygon.length === 0,
            ],
            [
              "a cell the design never closed is reported unbounded rather than drawn",
              (): boolean =>
                AutoMovieEngineDrawing.autoMovieDrawingCellSection(frame, [
                  { normal: { x: 1, y: 0, z: 0 }, offset: 10 },
                  { normal: { x: -1, y: 0, z: 0 }, offset: 0 },
                  { normal: { x: 0, y: 1, z: 0 }, offset: 3 },
                  { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
                ]).bounded === false,
            ],
            [
              "the plan of an unbounded cell says so instead of drawing a horizon",
              (): boolean => {
                const drawing: IAutoMovieDrawing =
                  AutoMovieEngineDrawing.deriveAutoMovieDrawing({
                    environment: unboundedCell(environment),
                    view: drawingView({ id: "unbounded" }),
                  });
                return (
                  // The same word the quantity report uses: the section exists and
                  // the closed cell it needs does not.
                  drawing.gaps.find(
                    (gap: IAutoMovieDrawingGap): boolean =>
                      gap.subject === "unbounded-space-cell",
                  )?.status === "not-run" &&
                  drawing.regions.every(
                    (region: IAutoMovieDrawingRegion): boolean =>
                      region.cell !== "open-cell",
                  )
                );
              },
            ],
          ]), {
            "a box the cut passes through sections at its own plan extent": true,
            "a box wholly above the cut sections to nothing": true,
            "a cell whose own half-spaces contradict sections to nothing": true,
            "a cell the design never closed is reported unbounded rather than drawn": true,
            "the plan of an unbounded cell says so instead of drawing a horizon": true,
          }, "a cross-section is the cell where the cut meets it and nothing where it does not");
    }

    // 8. Refusals.
    assert.deepEqual(namedFacts([
        [
          "a zero contributor bound is refused",
          (): boolean =>
            throwsError(
              (): IAutoMovieQuantityReport =>
                AutoMovieEngineDrawing.measureAutoMovieQuantities({
                  environment,
                  maxContributors: 0,
                }),
              "must be at least 1",
            ),
        ],
        [
          "a bound of one is accepted and names exactly one owner",
          (): boolean =>
            AutoMovieEngineDrawing.measureAutoMovieQuantities({
              environment,
              maxContributors: 1,
            }).findings.find(
              (entry: IAutoMovieQuantityFinding): boolean =>
                entry.subject === "element-count",
            )!.contributors.length === 1,
        ],
      ]), {
        "a zero contributor bound is refused": true,
        "a bound of one is accepted and names exactly one owner": true,
      }, "a malformed bound is refused at its own message");
  });
});

describe("AutoMovieEngineDrawing sheet sets", (): void => {
  /**
   * The same design with the front door's leaf on a slide, standing in a current
   * state that moves it `travel` metres along its own x.
   */
  function slidingDoor(
    environment: IAutoMovieBuiltEnvironment,
    travel: number,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      openings: environment.openings.map(
        (opening: IAutoMovieBuiltOpening): IAutoMovieBuiltOpening =>
          opening.id === "front-door"
            ? {
                ...opening,
                operation: {
                  panels: [
                    {
                      // The panel rectangle runs from the leaf's own origin, its
                      // centre, so the quarter that fits the void is declared.
                      id: "slide",
                      element: "door-leaf",
                      width: 0.4,
                      height: 1,
                      motion: {
                        kind: "prismatic" as const,
                        axis: { x: 1, y: 0, z: 0 },
                        min: 0,
                        max: 0.5,
                      },
                    },
                  ],
                  states: [
                    { id: "shut", panels: [{ panel: "slide", value: 0 }] },
                    { id: "ajar", panels: [{ panel: "slide", value: travel }] },
                  ],
                  state: "ajar",
                  hardware: [],
                },
              }
            : opening,
      ),
    };
  }

  /**
   * The same design with two leaves standing in one place, whose kind and id
   * spell `w|x` + `y` and `w` + `x|y`: joined with `|`, both read `w|x|y`.
   */
  function withAmbiguousOwners(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      elements: [
        ...environment.elements,
        ...[
          { id: "y", kind: "w|x" },
          { id: "x|y", kind: "w" },
        ].map(
          ({
            id,
            kind,
          }: {
            id: string;
            kind: string;
          }): {
            id: string;
            kind: string;
            parent: string;
            transform: IAutoMovieTransform;
            model: string;
            space: string;
          } => ({
            id,
            kind,
            parent: "shell",
            transform: drawingPlace(5, 1, 3),
            model: "leaf",
            space: "hall",
          }),
        ),
      ],
    };
  }

  /** The six views one revision is asked for, in the order the case reads them. */
  function sheetViews(): Array<[string, IAutoMovieDrawingView]> {
    return [
      ["floor-plan", drawingView({ id: "floor-plan" })],
      [
        "ceiling-plan",
        drawingView({
          id: "ceiling-plan",
          projection: "reflected-ceiling-plan",
          discipline: "ceiling",
          origin: { x: 0, y: 3.05, z: 0 },
          direction: { x: 0, y: 1, z: 0 },
          up: { x: 0, y: 0, z: -1 },
        }),
      ],
      ["finish-plan", drawingView({ id: "finish-plan", discipline: "finish" })],
      [
        "north-elevation",
        drawingView({
          id: "north-elevation",
          projection: "elevation",
          origin: { x: 0, y: 0, z: 0 },
          direction: { x: 0, y: 0, z: 1 },
          up: { x: 0, y: 1, z: 0 },
        }),
      ],
      [
        "section-a",
        drawingView({
          id: "section-a",
          projection: "section",
          origin: { x: 0, y: 0, z: 3 },
          direction: { x: 0, y: 0, z: 1 },
          up: { x: 0, y: 1, z: 0 },
        }),
      ],
      [
        "services-plan",
        drawingView({
          id: "services-plan",
          discipline: "mechanical",
          elementKinds: ["footing"],
        }),
      ],
    ];
  }

  /** Every view of one revision, keyed by the name the case calls it. */
  function derive(
    environment: IAutoMovieBuiltEnvironment,
    views: ReadonlyArray<[string, IAutoMovieDrawingView]>,
  ): Record<string, IAutoMovieDrawing> {
    const output: Record<string, IAutoMovieDrawing> = {};
    for (const [name, view] of views)
      output[name] = AutoMovieEngineDrawing.deriveAutoMovieDrawing({
        environment,
        view,
      });
    return output;
  }

  /**
   * The same design with one more door, as a void of its own on the same face.
   *
   * Placed at x 4.5..5.5 so it clears the front door and the oculus: two voids
   * that touch are one void authored twice, and the design refuses that.
   */
  function withSideDoor(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      openings: [
        ...environment.openings,
        {
          id: "side-door",
          kind: "door",
          boundary: "north",
          fill: null,
          profile: {
            outline: [
              { x: 4.5, y: 0 },
              { x: 5.5, y: 0 },
              { x: 5.5, y: 2.1 },
              { x: 4.5, y: 2.1 },
            ],
          },
        },
      ],
    };
  }

  /** The same design with the wall moved half a metre along the plan. */
  function movedWall(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      elements: environment.elements.map(
        (element: IAutoMovieBuiltElement): IAutoMovieBuiltElement =>
          element.id === "north-wall"
            ? { ...element, transform: drawingPlace(3.5, 1.5, 0.1) }
            : element,
      ),
    };
  }

  /**
   * One design, one revision, and every sheet and every count the building needs.
   *
   * The other drawing cases each prove one derivation against hand arithmetic.
   * This one checks that a floor plan, a reflected ceiling plan, a finish plan,
   * an elevation, a section, a services plan, a door schedule and a take-off are
   * eight readings of one graph rather than independently authored documents.
   * Selected metadata, counts, areas, digests and spans are checked; these
   * observations do not establish equality of every artifact field or prohibit
   * callers from editing returned records.
   *
   * The numbers are the fixture's own. The hall is 10 x 6 on plan, so its
   * cross-section is 60 m2; the door void is 0.9 x 2.1 = 1.89 m2 and the oculus
   * is a circle of radius 0.3, so the design's openings remove 1.89 + 0.09 pi
   * square metres from their host; the side door added below is 1 x 2.1, so it
   * adds exactly 2.1 more.
   *
   * Scenarios:
   *
   * 1. Six views of one environment answer for that environment and for the cut,
   *    projection and discipline each of them declared.
   * 2. The design, every sheet, the schedule and the take-off report one opening
   *    count, and the schedule's rows sum to it.
   * 3. Adding one door to the design adds it to the plan, the schedule and the
   *    take-off at once, at the void's own area.
   * 4. Moving one wall changes every sheet that draws it and no sheet that the cut
   *    already removed it from, and the leaf hung on that wall moves with it on
   *    the elevation, by the wall's own half metre.
   * 5. The finish plan fills the room its boundaries agree on and the ceiling plan
   *    names none, and each artifact declares the derivation it cannot perform
   *    rather than drawing a building that does not need it.
   * 6. Every sheet serializes to a sidecar carrying its own digest and the one
   *    environment they all came from.
   * 7. A leaf slid open by its opening's current operating state is drawn where the
   *    staged scene puts it, by exactly its travel, and a leaf at rest is drawn
   *    where it was.
   * 8. Two elements whose owner and layer differ only in where a `|` falls are two
   *    owners of their strokes, not one stroke drafted once.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Derives six views, an opening schedule and quantities from the atelier graph; checks declared view metadata, shared opening ids/counts, one added door's schedule and area, changed/unchanged sheet digests, leaf spans, region/gap summaries and SVG root markers.
   * @evidence contracts/development/testing.md#independent-expectations The authored hall gives 60 square metres, the front void gives 0.9 times 2.1 and the circular oculus gives pi times 0.09; the new side door adds 2.1. Literal six-view/count tables and elevation spans -1.95..-1.05 with -0.5 wall/-0.3 slide displacement anchor selected outputs independently of product-derived expectations.
   * @evidence contracts/development/common.md#meaningful-documentation Derives views, schedules and take-off from one revision. Checks a new opening, a shifted wall and a sliding leaf against affected artifacts, and exercises sidecar identity, finish and ceiling gaps, and distinct stroke owners.
   */
  test("one design, one revision, and every sheet and every count the building needs", (): void => {
    const environment: IAutoMovieBuiltEnvironment = drawingEnvironment();
    const views: [string, IAutoMovieDrawingView][] = sheetViews();
    const sheets: Record<string, IAutoMovieDrawing> = derive(environment, views);
    const schedule: IAutoMovieDrawingSchedule =
      readDrawingSchedule({
        environment,
        subject: "opening",
      });
    const quantities: IAutoMovieQuantityReport =
      AutoMovieEngineDrawing.measureAutoMovieQuantities({
        environment,
      });
    function total(report: IAutoMovieQuantityReport, subject: string): number {
      return report.findings.find(
        (finding: IAutoMovieQuantityFinding): boolean =>
          finding.subject === subject,
      )!.total;
    }

    // 1. Six questions asked of one design.
    assert.ok(test12ValuesClose(
        views.map(
          ([name, view]: [string, IAutoMovieDrawingView]): (
            | string
            | number
          )[] => [
            name,
            sheets[name]!.environment,
            sheets[name]!.view,
            sheets[name]!.projection,
            sheets[name]!.discipline,
            sheets[name]!.scale,
            view.scale,
          ],
        ),
        [
          [
            "floor-plan",
            "atelier",
            "floor-plan",
            "plan",
            "architectural",
            50,
            50,
          ],
          [
            "ceiling-plan",
            "atelier",
            "ceiling-plan",
            "reflected-ceiling-plan",
            "ceiling",
            50,
            50,
          ],
          ["finish-plan", "atelier", "finish-plan", "plan", "finish", 50, 50],
          [
            "north-elevation",
            "atelier",
            "north-elevation",
            "elevation",
            "architectural",
            50,
            50,
          ],
          [
            "section-a",
            "atelier",
            "section-a",
            "section",
            "architectural",
            50,
            50,
          ],
          [
            "services-plan",
            "atelier",
            "services-plan",
            "plan",
            "mechanical",
            50,
            50,
          ],
        ],
      ), "every sheet answers for the one environment and the convention it declared");
    // 2. One opening count, eight artifacts.
    assert.deepEqual([
        environment.openings.length,
        schedule.total,
        schedule.rows.reduce(
          (sum: number, row: IAutoMovieDrawingScheduleRow): number =>
            sum + row.count,
          0,
        ),
        total(quantities, "opening-count"),
        ...views.map(
          ([name]: [string, IAutoMovieDrawingView]): number =>
            sheets[name]!.openings.length,
        ),
      ], [3, 3, 3, 3, 3, 3, 3, 3, 3, 3], "the design, every sheet, the schedule and the take-off count one set of openings");
    assert.deepEqual(views.map(([name]: [string, IAutoMovieDrawingView]): string[] =>
        sheets[name]!.openings.map(
          (mark: IAutoMovieDrawingOpeningMark): string => mark.opening,
        ),
      ), views.map((): string[] => ["front-door", "oculus", "vent"]), "every sheet marks the openings the schedule lists, by the schedule's own ids");

    // 3. One added door reaches every artifact at once.
    const extended: IAutoMovieBuiltEnvironment = withSideDoor(environment);
    const extendedSheets: Record<string, IAutoMovieDrawing> = derive(
      extended,
      views,
    );
    const extendedSchedule: IAutoMovieDrawingSchedule =
      readDrawingSchedule({
        environment: extended,
        subject: "opening",
      });
    const extendedQuantities: IAutoMovieQuantityReport =
      AutoMovieEngineDrawing.measureAutoMovieQuantities({
        environment: extended,
      });
    assert.ok(test12ValuesClose(
        [
          extendedSheets["floor-plan"]!.openings.map(
            (mark: IAutoMovieDrawingOpeningMark): string => mark.opening,
          ),
          extendedSchedule.total,
          extendedSchedule.rows
            .filter(
              (row: IAutoMovieDrawingScheduleRow): boolean => row.kind === "door",
            )
            .map(
              (row: IAutoMovieDrawingScheduleRow): (string | number | null)[] => [
                row.mark,
                row.width,
                row.height,
                row.count,
              ],
            ),
          total(extendedQuantities, "opening-count"),
        ],
        [
          ["front-door", "oculus", "side-door", "vent"],
          4,
          // Two door types now, ordered by the model backing them: the leaf-backed
          // front door first, then the model-less void beside it.
          [
            ["door-01", 0.9, 2.1, 1],
            ["door-02", 1, 2.1, 1],
          ],
          4,
        ],
      ), "authoring one door adds one door to the plan, the schedule and the take-off");
    assert.deepEqual(namedFacts([
        [
          "before",
          (): boolean =>
            nclose(total(quantities, "opening-area"), 1.89 + Math.PI * 0.09),
        ],
        [
          "after",
          (): boolean =>
            nclose(
              total(extendedQuantities, "opening-area"),
              1.89 + Math.PI * 0.09 + 2.1,
            ),
        ],
      ]), { before: true, after: true }, "the take-off grows by the new void's own area and by nothing else");

    // 4. One moved wall, and only the sheets that draw it.
    const movedSheets: Record<string, IAutoMovieDrawing> = derive(
      movedWall(environment),
      views,
    );
    assert.deepEqual(views.map(
        ([name]: [string, IAutoMovieDrawingView]): (string | boolean)[] => [
          name,
          movedSheets[name]!.digest !== sheets[name]!.digest,
        ],
      ), [
        ["floor-plan", true],
        // The ceiling plan looks up from 3.05 m and the section keeps what lies
        // beyond z = 3: both cuts removed the wall before it could be drafted, so
        // a wall that moves within the plan changes neither sheet. The voids they
        // still mark sit on the boundary's own face, which the element's
        // transform does not move.
        ["ceiling-plan", false],
        ["finish-plan", true],
        ["north-elevation", true],
        ["section-a", false],
        // A services plan draws footings, and the wall is not one.
        ["services-plan", false],
      ], "moving one wall moves every sheet that draws it and no sheet that does not");

    function facadeSpan(
      drawing: IAutoMovieDrawing,
      owner: string,
    ): { min: number; max: number } {
      return AutoMovieEngineDrawing.autoMovieDrawingRange(
        drawing.lines
          .filter((line: IAutoMovieDrawingLine): boolean => line.owner === owner)
          .flatMap((line: IAutoMovieDrawingLine): number[] => [
            line.from.x,
            line.to.x,
          ]),
      );
    }
    assert.ok(((): boolean => {
        // The leaf is the wall's child, so the wall's half metre is the leaf's;
        // the elevation's page right axis runs against world x, so both ends of
        // its span move by -0.5. The void the leaf fills does not move with it,
        // because a boundary's face is its own record and not the element's.
        const before: { min: number; max: number } = facadeSpan(
          sheets["north-elevation"]!,
          "door-leaf",
        );
        const after: { min: number; max: number } = facadeSpan(
          movedSheets["north-elevation"]!,
          "door-leaf",
        );
        return (
          nclose(before.min, -1.95) &&
          nclose(before.max, -1.05) &&
          nclose(after.min - before.min, -0.5) &&
          nclose(after.max - before.max, -0.5)
        );
      })(), "the leaf hung on the facade moves on the elevation exactly as its wall does");

    // 5. What each sheet fills in, and what it refuses to.
    assert.ok(test12ValuesClose(
        [
          sheets["finish-plan"]!.regions.map(
            (region: IAutoMovieDrawingRegion): (string | number | null)[] => [
              region.space,
              region.finish,
              region.area,
            ],
          ),
          sheets["ceiling-plan"]!.regions.map(
            (region: IAutoMovieDrawingRegion): (string | number | null)[] => [
              region.space,
              region.finish,
              region.area,
            ],
          ),
          sheets["north-elevation"]!.regions.length,
        ],
        [[["hall", "plaster", 60]], [["roof-deck", null, 60]], 0],
      ), "the finish plan fills the room its boundaries agree on and the ceiling names none");
    assert.deepEqual(namedFacts([
        [
          "a finish plan says it cannot hatch a build-up it was never handed",
          (): boolean =>
            sheets["finish-plan"]!.gaps.find(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "material-build-up",
            )?.status === "unsupported",
        ],
        [
          "a services plan says it draws no network, only the elements it filtered",
          (): boolean =>
            sheets["services-plan"]!.gaps.find(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "service-network",
            )?.status === "unsupported",
        ],
        [
          "the schedule says it knows a door's size and not its performance",
          (): boolean =>
            schedule.gaps.find(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "opening-performance",
            )?.status === "unsupported",
        ],
        [
          "the take-off says no material and no cut waste can be taken off yet",
          (): boolean =>
            ["material-quantity", "pattern-cut-waste"].every(
              (subject: string): boolean =>
                quantities.gaps.find(
                  (gap: IAutoMovieDrawingGap): boolean => gap.subject === subject,
                )?.status === "unsupported",
            ),
        ],
        [
          "every sheet declares that it classifies depth rather than occlusion",
          (): boolean =>
            views.every(
              ([name]: [string, IAutoMovieDrawingView]): boolean =>
                sheets[name]!.gaps.find(
                  (gap: IAutoMovieDrawingGap): boolean =>
                    gap.subject === "hidden-line-removal",
                )?.status === "unsupported",
            ),
        ],
      ]), {
        "a finish plan says it cannot hatch a build-up it was never handed": true,
        "a services plan says it draws no network, only the elements it filtered": true,
        "the schedule says it knows a door's size and not its performance": true,
        "the take-off says no material and no cut waste can be taken off yet": true,
        "every sheet declares that it classifies depth rather than occlusion": true,
      }, "each artifact names the derivation it cannot perform on this design");

    // 6. The sidecar of each sheet.
    assert.ok(views.every(([name, view]: [string, IAutoMovieDrawingView]): boolean => {
        const svg: string = AutoMovieEngineDrawing.autoMovieDrawingToSvg({
          drawing: sheets[name]!,
          view,
        });
        return (
          svg.includes('data-automovie-environment="atelier"') &&
          svg.includes(`data-automovie-view="${name}"`) &&
          svg.includes(`data-automovie-digest="${sheets[name]!.digest}"`) &&
          svg.endsWith("\n</svg>")
        );
      }), "every sheet serializes as a sidecar of its own digest and one environment");

    // 7-8. Operating-state and owner-identity cases retain their original order.
    {
        // 7. The operating state the scene stages is the one the sheet draws.
        const elevation: IAutoMovieDrawingView = views.find(
          ([name]: [string, IAutoMovieDrawingView]): boolean =>
            name === "north-elevation",
        )![1];
        function leafSpan(travel: number): { min: number; max: number } {
          return facadeSpan(
            AutoMovieEngineDrawing.deriveAutoMovieDrawing({
              environment: slidingDoor(environment, travel),
              view: elevation,
            }),
            "door-leaf",
          );
        }
        assert.ok(((): boolean => {
            // The slide runs along the leaf's own x, which is world x here, and the
            // elevation's page right axis runs against world x.
            const rest: { min: number; max: number } = leafSpan(0);
            const slid: { min: number; max: number } = leafSpan(0.3);
            return (
              nclose(rest.min, -1.95) &&
              nclose(rest.max, -1.05) &&
              nclose(slid.min - rest.min, -0.3) &&
              nclose(slid.max - rest.max, -0.3)
            );
          })(), "a leaf slid by its current state is drawn by exactly its travel");
        // 8. A stroke's identity cannot be confused by text inside its fields.
        const ambiguous: IAutoMovieDrawing =
          AutoMovieEngineDrawing.deriveAutoMovieDrawing({
            environment: withAmbiguousOwners(environment),
            view: views[0]![1],
          });
        assert.deepEqual(["y", "x|y"].map(
            (owner: string): boolean =>
              ambiguous.lines.filter(
                (line: IAutoMovieDrawingLine): boolean => line.owner === owner,
              ).length > 0,
          ), [true, true], "owners whose names share a separator keep their own strokes");
    }
  });
});

describe("AutoMovieEngineDrawing space schedule", (): void => {
  /** A closed four-faced volume, wound counter-clockwise seen from outside. */
  function tetrahedronSpace(): IAutoMovieBuiltSpace {
    return {
      id: "vault",
      kind: "room",
      parent: "site",
      cells: [],
      shell: {
        vertices: [
          { x: 0, y: 0, z: 0 },
          { x: 1, y: 0, z: 0 },
          { x: 0, y: 0, z: 1 },
          { x: 0, y: 1, z: 0 },
        ],
        triangles: [0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2],
      },
    };
  }

  /**
   * The tetrahedron vault carrying 130,000 more vertices at its interior point
   * (0.25, 0.25, 0.25), which no triangle references and validation allows. The
   * large finite list exercises folding without a spread argument per vertex; the
   * box stays the tetrahedron's own 0..1 on every axis.
   */
  function crowdedVaultSpace(): IAutoMovieBuiltSpace {
    const vault: IAutoMovieBuiltSpace = tetrahedronSpace();
    return {
      ...vault,
      shell: {
        vertices: [
          ...vault.shell!.vertices,
          ...Array.from(
            { length: 130_000 },
            (): IAutoMovieVector3 => ({ x: 0.25, y: 0.25, z: 0.25 }),
          ),
        ],
        triangles: vault.shell!.triangles,
      },
    };
  }

  function byText(left: string, right: string): number {
    return left < right ? -1 : left > right ? 1 : 0;
  }

  /** The one row a zone owns, since a room schedule gives each zone its own. */
  function row(
    schedule: IAutoMovieDrawingSchedule,
    space: string,
  ): {
    place: IAutoMovieDrawingSpacePlace | null;
    mark: string;
    kind: string;
    model: string | null;
    width: number | null;
    height: number | null;
    count: number;
    members: string[];
    omittedMembers: number;
    basis: "profile" | "fill" | "unmeasured";
  } {
    const found: IAutoMovieDrawingScheduleRow = schedule.rows.find(
      (candidate: IAutoMovieDrawingScheduleRow): boolean =>
        candidate.members.includes(space),
    )!;
    // Narrowed here rather than at every read. `place` is a discriminated union
    // since an opening and a connector gained their own locations, and a room row
    // is the only variant carrying declared volume, contents and fidelity.
    // Main hall.place expectations include kind="space"; this cast itself does
    // not check the discriminant for every alternate-volume probe.
    return {
      ...found,
      place: found.place as IAutoMovieDrawingSpacePlace | null,
    };
  }

  /** The same design with one more logical space under the building root. */
  function withSpace(
    environment: IAutoMovieBuiltEnvironment,
    space: IAutoMovieBuiltSpace,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      spaces: [...environment.spaces, space],
    };
  }

  /** The same design with two rooms alike in every scheduled column. */
  function twinRooms(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      spaces: [
        ...environment.spaces,
        {
          id: "cell-west",
          kind: "cell",
          parent: "site",
          cells: [
            drawingCell("west-cell", { x: 0, y: 0, z: 0 }, { x: 2, y: 2, z: 2 }),
          ],
        },
        {
          id: "cell-east",
          kind: "cell",
          parent: "site",
          cells: [
            drawingCell("east-cell", { x: 8, y: 0, z: 0 }, { x: 10, y: 2, z: 2 }),
          ],
        },
      ],
    };
  }

  /** The same design with `count` more staged leaves standing in the hall. */
  function withExtraLeaves(
    environment: IAutoMovieBuiltEnvironment,
    count: number,
  ): IAutoMovieBuiltEnvironment {
    return {
      ...environment,
      elements: [
        ...environment.elements,
        ...Array.from(
          { length: count },
          (
            _: unknown,
            index: number,
          ): {
            id: string;
            kind: string;
            parent: string;
            transform: {
              translation: { x: number; y: number; z: number };
              rotation: { x: number; y: number; z: number; w: number };
              scale: { x: number; y: number; z: number };
            };
            model: string;
            space: string;
          } => ({
            id: `crate-${String(index).padStart(2, "0")}`,
            kind: "prop",
            parent: "shell",
            transform: {
              translation: { x: 1 + index * 0.1, y: 0.5, z: 1 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
            },
            model: "leaf",
            space: "hall",
          }),
        ),
      ],
    };
  }

  /**
   * A room schedule is the index a reviewer works a building from.
   *
   * Every number below is hand arithmetic over the fixture's own declarations.
   * The hall is declared 0..10 x 0..3 x 0..6, and its contents run from the
   * footing's underside at y -0.7 to the wall head at y 3, so the declared cell
   * and the content box are not the same box. The roof deck is the opposite case:
   * it is declared over the whole 10 x 6 plan while the only thing standing on it
   * is a beam over x 0..6, z 2.85..3.15, demonstrating that declared and content
   * boxes answer different questions.
   *
   * Scenarios:
   *
   * 1. Every declared space is one row, the total is the design's own space count,
   *    and the row counts sum to it.
   * 2. A room is located: building, parent, declared cell, content box, volume
   *    fidelity, membership, adjacency and connections all come from the
   *    environment's own declarations rather than from id shape.
   * 3. A space that states no volume is `unmeasured` with null dimensions and a
   *    declared gap, and its contents are still measured.
   * 4. Membership is bounded like any schedule sample, and the omitted count
   *    reconciles the observed full population count.
   * 5. A shell-stated space is measured from its own vertices, including a shell
   *    with a large pre-existing interior vertex list; a chamfered cell and an
   *    unclosed cell are refused rather than approximated.
   * 6. Two identical rooms are two rows, marked in an order the authoring order
   *    cannot reach, and the same design schedules the same digest twice.
   * 7. Opening and connector rows carry their own place discriminants and no
   *    obsolete location gap.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Schedules the existing atelier spaces and checks one row per space, row-count reconciliation, literal hall/deck/site declared and content boxes, membership/adjacency/connector summaries, empty-volume gaps, bounded content counts, alternate volume spellings and ordering/digest behavior.
   * @evidence contracts/development/testing.md#independent-expectations Authored hall planes give 0..10 by 0..3 by 0..6, the footing lowers content to -0.7 and the beam gives deck content x=0..6/y=3..3.4/z=2.85..3.15. Literal ids/counts, tetrahedron coordinates, twin-cell bounds and 11 added leaves supply expectations independently of scheduling calculations; copied interior shell vertices leave 0..1 bounds unchanged.
   * @evidence contracts/development/common.md#meaningful-documentation Checks space volume and content bounds, scoped members and the retained/omitted content split. Exercises semantic, closed, open and faceted spaces, reordered declarations and independently named rooms of equal shape.
   */
  test("A room schedule is the index a reviewer works a building from", (): void => {
    const environment: IAutoMovieBuiltEnvironment = drawingEnvironment();
    const schedule: IAutoMovieDrawingSchedule =
      readDrawingSchedule({
        environment,
        subject: "space",
      });

    // 1. One row per zone, reconciled with the design.
    assert.deepEqual([
        schedule.subject,
        schedule.total,
        schedule.rows.length,
        schedule.rows.reduce(
          (sum: number, row: IAutoMovieDrawingScheduleRow): number =>
            sum + row.count,
          0,
        ),
        environment.spaces.length,
      ], ["space", 3, 3, 3, 3], "a room schedule lists rooms rather than room types");
    assert.deepEqual(schedule.rows
        .flatMap((row: IAutoMovieDrawingScheduleRow): string[] => row.members)
        .sort(byText), ["hall", "roof-deck", "site"], "every declared zone is named once, by the id the design gave it");

    // 2. A room is located.
    const hall: {
      place: IAutoMovieDrawingSpacePlace | null;
      mark: string;
      kind: string;
      model: string | null;
      width: number | null;
      height: number | null;
      count: number;
      members: string[];
      omittedMembers: number;
      basis: "profile" | "fill" | "unmeasured";
    } = row(schedule, "hall");
    assert.ok(test12ValuesClose(
        [hall.mark, hall.kind, hall.model, hall.width, hall.height, hall.basis],
        // Widest horizontal extent against clear height: the cell is 10 by 6 on
        // plan and 3 tall.
        ["room-01", "room", null, 10, 3, "profile"],
      ), "a room is scheduled at the size of its own declared volume");
    assert.ok(test12ValuesClose(hall.place, {
        kind: "space",
        building: "unit-a",
        parent: "site",
        declared: {
          min: { x: 0, y: 0, z: 0 },
          max: { x: 10, y: 3, z: 6 },
        },
        // The footing hangs 0.7 below the floor the cell starts at, so the
        // contents leave the cell downwards. The cell says how far the room
        // reaches; this says where its content is.
        content: {
          min: { x: 0, y: -0.7, z: 0 },
          max: { x: 10, y: 3, z: 6 },
        },
        fidelity: "exact",
        contents: [
          "atelier/door-leaf",
          "atelier/floor-slab",
          "atelier/footing",
          "atelier/north-wall",
        ],
        omittedContents: 0,
        adjacent: ["roof-deck"],
        connectors: ["roof-stair", "service-ramp"],
      }), "a room states where it is, what is in it, and what reaches it");
    const deck: {
      place: IAutoMovieDrawingSpacePlace | null;
      mark: string;
      kind: string;
      model: string | null;
      width: number | null;
      height: number | null;
      count: number;
      members: string[];
      omittedMembers: number;
      basis: "profile" | "fill" | "unmeasured";
    } = row(schedule, "roof-deck");
    assert.ok(test12ValuesClose(
        [deck.place?.declared, deck.place?.content],
        [
          { min: { x: 0, y: 3, z: 0 }, max: { x: 10, y: 3.5, z: 6 } },
          // One beam, nowhere near three of the cell's four plan corners.
          { min: { x: 0, y: 3, z: 2.85 }, max: { x: 6, y: 3.4, z: 3.15 } },
        ],
      ), "the deck reports its cell and its contents separately");
    assert.deepEqual([deck.place?.adjacent, deck.place?.parent, deck.place?.building], [["hall"], "site", "unit-a"], "the deck reports its adjacent hall, parent and building");

    // 3. A zone that states no volume.
    const site: {
      place: IAutoMovieDrawingSpacePlace | null;
      mark: string;
      kind: string;
      model: string | null;
      width: number | null;
      height: number | null;
      count: number;
      members: string[];
      omittedMembers: number;
      basis: "profile" | "fill" | "unmeasured";
    } = row(schedule, "site");
    assert.deepEqual([
        site.width,
        site.height,
        site.basis,
        site.place?.declared,
        site.place?.parent,
      ], [null, null, "unmeasured", null, null], "a purely semantic container is unmeasured rather than zero-sized");
    assert.ok(test12ValuesClose(
        [site.place?.content, site.place?.contents.length, site.place?.fidelity],
        [
          { min: { x: 0, y: -0.7, z: 0 }, max: { x: 10, y: 3.4, z: 6 } },
          5,
          "exact",
        ],
      ), "a container with no volume of its own still measures what stands under it");
    assert.deepEqual(schedule.gaps.map((gap: IAutoMovieDrawingGap): string[] => [
        gap.subject,
        gap.status,
      ]), [
        // `space-enclosure` states the other half of what a room row omits: the
        // fit-out gap covers what stands IN a room, this covers what encloses it.
        // Its content is asserted by the space enclosure gap suite.
        ["space-enclosure", "unsupported"],
        ["space-fit-out", "unsupported"],
        ["space-geometry", "not-run"],
      ], "the schedule says which zones it could not bound, and never prints a zero");
    assert.ok(schedule.gaps
        .find(
          (gap: IAutoMovieDrawingGap): boolean =>
            gap.subject === "space-geometry",
        )!
        .reason.startsWith("1 space(s) state no volume"), "the unbounded zone is counted in the gap rather than described as empty");

    // 4. Bounded membership.
    const crowded: IAutoMovieDrawingSchedule =
      readDrawingSchedule({
        environment: withExtraLeaves(environment, 11),
        subject: "space",
      });
    const crowdedHall: {
      place: IAutoMovieDrawingSpacePlace | null;
      mark: string;
      kind: string;
      model: string | null;
      width: number | null;
      height: number | null;
      count: number;
      members: string[];
      omittedMembers: number;
      basis: "profile" | "fill" | "unmeasured";
    } = row(crowded, "hall")!;
    assert.deepEqual([
        crowdedHall.place?.contents.length,
        crowdedHall.place?.omittedContents,
        (crowdedHall.place?.contents.length ?? 0) +
          (crowdedHall.place?.omittedContents ?? 0),
      ], [8, 7, 15], "a crowded zone names the bound's worth and counts the rest");

    // 5. Existing alternate-volume cases run before the original ordering cases.
    {
        // 5. Other spellings of a declared volume.
        assert.deepEqual(namedFacts([
            [
              "a shelled zone is measured from its own vertices",
              (): boolean => {
                const shelled: {
                  place: IAutoMovieDrawingSpacePlace | null;
                  mark: string;
                  kind: string;
                  model: string | null;
                  width: number | null;
                  height: number | null;
                  count: number;
                  members: string[];
                  omittedMembers: number;
                  basis: "profile" | "fill" | "unmeasured";
                } = row(
                  readDrawingSchedule({
                    environment: withSpace(environment, tetrahedronSpace()),
                    subject: "space",
                  }),
                  "vault",
                );
                return (
                  shelled.basis === "profile" &&
                  nclose(shelled.width ?? NaN, 1, 0) &&
                  nclose(shelled.height ?? NaN, 1, 0) &&
                  nclose(shelled.place?.declared?.max.z ?? NaN, 1, 0)
                );
              },
            ],
            [
              "a shell of over 130,000 vertices is bounded like a small one",
              (): boolean => {
                const crowded: {
                  place: IAutoMovieDrawingSpacePlace | null;
                  mark: string;
                  kind: string;
                  model: string | null;
                  width: number | null;
                  height: number | null;
                  count: number;
                  members: string[];
                  omittedMembers: number;
                  basis: "profile" | "fill" | "unmeasured";
                } = row(
                  readDrawingSchedule({
                    environment: withSpace(environment, crowdedVaultSpace()),
                    subject: "space",
                  }),
                  "vault",
                );
                return (
                  crowded.basis === "profile" &&
                  nclose(crowded.width ?? NaN, 1, 0) &&
                  nclose(crowded.height ?? NaN, 1, 0) &&
                  test12ValuesClose(crowded.place?.declared, {
                    min: { x: 0, y: 0, z: 0 },
                    max: { x: 1, y: 1, z: 1 },
                  })
                );
              },
            ],
            [
              "a zone stated over two cells reports the box that holds both",
              (): boolean => {
                const twin: {
                  place: IAutoMovieDrawingSpacePlace | null;
                  mark: string;
                  kind: string;
                  model: string | null;
                  width: number | null;
                  height: number | null;
                  count: number;
                  members: string[];
                  omittedMembers: number;
                  basis: "profile" | "fill" | "unmeasured";
                } = row(
                  readDrawingSchedule({
                    environment: withSpace(environment, {
                      id: "wing",
                      kind: "room",
                      parent: "site",
                      cells: [
                        drawingCell(
                          "wing-a",
                          { x: 0, y: 0, z: 0 },
                          { x: 2, y: 2, z: 2 },
                        ),
                        drawingCell(
                          "wing-b",
                          { x: 4, y: 0, z: 0 },
                          { x: 6, y: 1, z: 2 },
                        ),
                      ],
                    }),
                    subject: "space",
                  }),
                  "wing",
                );
                return (
                  nclose(twin.place?.declared?.min.x ?? NaN, 0, 0) &&
                  nclose(twin.place?.declared?.max.x ?? NaN, 6, 0) &&
                  nclose(twin.place?.declared?.max.y ?? NaN, 2, 0)
                );
              },
            ],
            [
              "a chamfered cell is refused rather than boxed off from a guess",
              (): boolean =>
                row(
                  readDrawingSchedule({
                    environment: withSpace(environment, {
                      id: "bevel",
                      kind: "room",
                      parent: "site",
                      cells: [
                        {
                          id: "bevel-cell",
                          planes: [
                            ...drawingCell(
                              "square",
                              { x: 0, y: 0, z: 0 },
                              { x: 2, y: 2, z: 2 },
                            ).planes,
                            { normal: { x: 1, y: 0, z: 1 }, offset: 3 },
                          ],
                        },
                      ],
                    }),
                    subject: "space",
                  }),
                  "bevel",
                ).basis === "unmeasured",
            ],
            [
              "a cell left open on one side is refused for the same reason",
              (): boolean =>
                row(
                  readDrawingSchedule({
                    environment: withSpace(environment, {
                      id: "open",
                      kind: "room",
                      parent: "site",
                      cells: [
                        {
                          id: "open-cell",
                          planes: drawingCell(
                            "square",
                            { x: 0, y: 0, z: 0 },
                            { x: 2, y: 2, z: 2 },
                          ).planes.slice(1),
                        },
                      ],
                    }),
                    subject: "space",
                  }),
                  "open",
                ).place?.declared === null,
            ],
            [
              "a zone with nothing in it at any depth measures no content at all",
              (): boolean =>
                row(
                  readDrawingSchedule({
                    environment: withSpace(environment, {
                      id: "cellar",
                      kind: "room",
                      parent: "site",
                      cells: [
                        drawingCell(
                          "cellar-cell",
                          { x: 0, y: -3, z: 0 },
                          { x: 2, y: -1, z: 2 },
                        ),
                      ],
                    }),
                    subject: "space",
                  }),
                  "cellar",
                ).place?.content === null,
            ],
            [
              "a zone declaring a faceted approximation says so on its row",
              (): boolean =>
                row(
                  readDrawingSchedule({
                    environment: withSpace(environment, {
                      id: "apse",
                      kind: "room",
                      parent: "site",
                      fidelity: "faceted",
                      cells: [
                        drawingCell(
                          "apse-cell",
                          { x: 0, y: 0, z: 0 },
                          { x: 2, y: 2, z: 2 },
                        ),
                      ],
                    }),
                    subject: "space",
                  }),
                  "apse",
                ).place?.fidelity === "faceted",
            ],
          ]), {
            "a shelled zone is measured from its own vertices": true,
            "a shell of over 130,000 vertices is bounded like a small one": true,
            "a zone stated over two cells reports the box that holds both": true,
            "a chamfered cell is refused rather than boxed off from a guess": true,
            "a cell left open on one side is refused for the same reason": true,
            "a zone with nothing in it at any depth measures no content at all": true,
            "a zone declaring a faceted approximation says so on its row": true,
          }, "a zone is measured from whatever spelling it declared, or from neither");
    }

    // 6. Two rooms that are alike are still two rooms.
    const twins: IAutoMovieBuiltEnvironment = twinRooms(environment);
    const twinned: IAutoMovieDrawingSchedule =
      readDrawingSchedule({
        environment: twins,
        subject: "space",
      });
    assert.deepEqual(twinned.rows
        .filter(
          (candidate: IAutoMovieDrawingScheduleRow): boolean =>
            candidate.kind === "cell",
        )
        .map((candidate: IAutoMovieDrawingScheduleRow): (string | string[])[] => [
          candidate.mark,
          candidate.members,
        ]), [
        ["cell-01", ["cell-east"]],
        ["cell-02", ["cell-west"]],
      ], "identical rooms are separate rows, marked in an order the design cannot set");
    assert.deepEqual(readDrawingSchedule({
        environment: { ...twins, spaces: [...twins.spaces].reverse() },
        subject: "space",
      }).digest, twinned.digest, "the order the design listed its spaces in does not reach the schedule");
    assert.deepEqual(readDrawingSchedule({
        environment: drawingEnvironment(),
        subject: "space",
      }).digest, schedule.digest, "the same design schedules the same digest twice");
    assert.notDeepEqual(readDrawingSchedule({
        environment: withSpace(environment, {
          id: "cellar",
          kind: "room",
          parent: "site",
          cells: [
            drawingCell(
              "cellar-cell",
              { x: 0, y: -3, z: 0 },
              { x: 2, y: -1, z: 2 },
            ),
          ],
        }),
        subject: "space",
      }).digest, schedule.digest, "adding a cellar changes the schedule digest");

    // 7. Opening and connector place kinds have no obsolete location gap.
    assert.deepEqual((["opening", "connector"] as const).map(
        (subject: "opening" | "connector"): boolean[] => {
          const other: IAutoMovieDrawingSchedule =
            readDrawingSchedule({
              environment,
              subject,
            });
          return [
            other.rows.every(
              (candidate: IAutoMovieDrawingScheduleRow): boolean =>
                candidate.place?.kind === subject,
            ),
            // The gap this replaced. It said the location had to be read from the
            // design; the design is where the derivation now reads it from.
            other.gaps.some(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === `${subject}-location`,
            ),
          ];
        },
      ), [
        [true, false],
        [true, false],
      ], "an opening and a connector now state a place, and owe no gap for it");
  });
});

describe("AutoMovieEngineDrawing space enclosure gap", (): void => {
  /**
   * A room schedule says out loud that it states nothing about what encloses a
   * room.
   *
   * A room row carries contents and graph relations without deriving its
   * enclosure. This test checks that the schedule declares that unavailable
   * interpretation explicitly, and confines the declaration to the space
   * subject.
   *
   * Scenarios:
   *
   * 1. A room schedule declares the enclosure gap, as `unsupported` rather than
   *    `not-run`: this is an undelivered derivation rather than missing author
   *    input.
   * 2. An opening and a connector owe no enclosure gap. They are not enclosed by
   *    boundaries, they _are_ the separation or the passage, and widening the gap
   *    to every subject would file a gap nothing could ever close.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls deriveDrawingSchedule for space/opening/connector subjects and checks space-enclosure presence/status versus absence for the other two subjects. This catches a missing gap, incorrect not-run status or applying the space policy to every schedule.
   * @evidence contracts/development/testing.md#independent-expectations The expected unsupported status and subject-specific presence are explicit reporting policy, not calculated from schedule output. The authored atelier fixture supplies admitted subject populations; no inferred ceiling kind or rendered enclosure supplies the answer.
   * @evidence contracts/development/common.md#meaningful-documentation Requires a space schedule to emit the unsupported enclosure gap. Exercises opening and connector schedules as the other subjects and checks that neither carries that gap.
   */
  test("A room schedule says out loud that it states nothing about what encloses a room", (): void => {
    function gapOf(
      subject: "space" | "opening" | "connector",
    ): IAutoMovieDrawingGap | null {
      return (
        readDrawingSchedule({
          environment: drawingEnvironment(),
          subject,
        }).gaps.find(
          (gap: IAutoMovieDrawingGap): boolean =>
            gap.subject === "space-enclosure",
        ) ?? null
      );
    }

    const enclosure: IAutoMovieDrawingGap | null = gapOf("space");

    assert.deepEqual(namedFacts([
        ["a room owes the gap", (): boolean => enclosure !== null],
        // This declaration distinguishes missing product derivation from author input.
        ["as unsupported", (): boolean => enclosure?.status === "unsupported"],
        ["an opening owes none", (): boolean => gapOf("opening") === null],
        ["a connector owes none", (): boolean => gapOf("connector") === null],
      ]), {
        "a room owes the gap": true,
        "as unsupported": true,
        "an opening owes none": true,
        "a connector owes none": true,
      }, "a room schedule declares what it says about the boundaries around a room");
  });
});

describe("AutoMovieEngineDrawing subject locations", (): void => {
  /**
   * Schedule subjects retain their distinct declared graph locations.
   *
   * Opening places name their host boundary and spaces; connector places name
   * stops; space places retain their own discriminant and content/relation
   * fields. The fixture has distinct opening/connector types, so each tested row
   * represents one occurrence rather than the first place of a grouped
   * multi-member row.
   *
   * Scenarios:
   *
   * 1. An opening states its host boundary and the regions that boundary joins,
   *    under `kind: "opening"`, and the building those regions belong to.
   * 2. Each authored two-ended connector states both declared endpoint spaces.
   * 3. Neither subject owes a location gap any more. Asserted as an absence, because
   *    relabelling a gap and retiring it look identical to a reader who only
   *    checks that the status is no longer wrong.
   * 4. Room places carry the `space` discriminant and their building and
   *    content/adjacency/connector collection fields.
   * 5. A boundary citing no region is still refused by validation, which is why
   *    `separates` is never empty and the derivation needs no case for it. The
   *    refusal is asserted here rather than assumed, because the JSDoc on the
   *    field rests on it.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Derives actual schedules for all three subjects, guards their 3/2/3 row populations, checks opening boundary/space/building identity, connector endpoint/building identity, removal of obsolete location gaps and space-place shape, then requires validation refusal for an empty boundary space list.
   * @evidence contracts/development/testing.md#independent-expectations The authored north boundary names hall in unit-a, and both existing connectors declare hall/roof-deck endpoints. Literal location discriminants, identities and absent-gap subjects anchor the expected records; room shape checks do not claim independent values for every room field.
   * @evidence contracts/development/common.md#meaningful-documentation Checks a hall-side opening, connectors with two landing spaces and a room row. Requires each location shape to resolve its own identities and a boundary with zero spaces to fail at its declared path.
   */
  test("schedule subjects retain their distinct declared graph locations", (): void => {
    const environment: IAutoMovieBuiltEnvironment = drawingEnvironment();
    function scheduleOf(
      subject: "space" | "opening" | "connector",
    ): IAutoMovieDrawingSchedule {
      return readDrawingSchedule({
        environment,
        subject,
      });
    }

    const openings: IAutoMovieDrawingSchedule = scheduleOf("opening");
    const connectors: IAutoMovieDrawingSchedule = scheduleOf("connector");
    assert.deepEqual([
        openings.rows.length,
        connectors.rows.length,
        scheduleOf("space").rows.length,
      ], [3, 2, 3], "authored subject populations cannot vanish");

    assert.deepEqual(namedFacts([
        [
          "every row states an opening place",
          (): boolean =>
            openings.rows.every(
              (row: IAutoMovieDrawingScheduleRow): boolean =>
                row.place?.kind === "opening",
            ),
        ],
        [
          "naming its host boundary",
          (): boolean =>
            openings.rows.every(
              (row: IAutoMovieDrawingScheduleRow): boolean =>
                row.place?.kind === "opening" && row.place.boundary === "north",
            ),
        ],
        [
          "and the regions that boundary joins",
          (): boolean =>
            openings.rows.every(
              (row: IAutoMovieDrawingScheduleRow): boolean =>
                row.place?.kind === "opening" &&
                row.place.separates.join() === "hall",
            ),
        ],
        [
          "and the building unit those regions belong to",
          (): boolean =>
            openings.rows.every(
              (row: IAutoMovieDrawingScheduleRow): boolean =>
                row.place?.kind === "opening" && row.place.building === "unit-a",
            ),
        ],
        // The gap this replaced. Retiring it and relabelling it read the same to
        // anyone who only checks that the status stopped being wrong.
        [
          "and owes no location gap",
          (): boolean =>
            openings.gaps.some(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "opening-location",
            ) === false,
        ],
      ]), {
        "every row states an opening place": true,
        "naming its host boundary": true,
        "and the regions that boundary joins": true,
        "and the building unit those regions belong to": true,
        "and owes no location gap": true,
      }, "an opening is located by the separation it is cut into");

    assert.deepEqual(namedFacts([
        [
          "every row states a connector place",
          (): boolean =>
            connectors.rows.every(
              (row: IAutoMovieDrawingScheduleRow): boolean =>
                row.place?.kind === "connector",
            ),
        ],
        // Both ends, ascending. The fixture's runs are two-ended, so this states
        // the pair; the derivation reads landings the same way, which is what
        // makes a lift serving four floors report four rather than two.
        [
          "naming both of its stops",
          (): boolean =>
            connectors.rows.every(
              (row: IAutoMovieDrawingScheduleRow): boolean =>
                row.place?.kind === "connector" &&
                row.place.stops.join() === "hall,roof-deck",
            ),
        ],
        [
          "and the building unit they belong to",
          (): boolean =>
            connectors.rows.every(
              (row: IAutoMovieDrawingScheduleRow): boolean =>
                row.place?.kind === "connector" &&
                row.place.building === "unit-a",
            ),
        ],
        [
          "and owes no location gap",
          (): boolean =>
            connectors.gaps.some(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "connector-location",
            ) === false,
        ],
      ]), {
        "every row states a connector place": true,
        "naming both of its stops": true,
        "and the building unit they belong to": true,
        "and owes no location gap": true,
      }, "a connector is located by the regions its declared stops stand in");

    assert.deepEqual(namedFacts([
        [
          "every room row is discriminated as a space",
          (): boolean =>
            scheduleOf("space").rows.every(
              (row: IAutoMovieDrawingScheduleRow): boolean =>
                row.place?.kind === "space",
            ),
        ],
        // The union's cost, if it had one, would land here: a variant that lost a
        // field would still satisfy every assertion above.
        [
          "and still carries what a room answers with",
          (): boolean =>
            scheduleOf("space").rows.every(
              (row: IAutoMovieDrawingScheduleRow): boolean =>
                row.place?.kind === "space" &&
                typeof row.place.building === "string" &&
                Array.isArray(row.place.contents) &&
                Array.isArray(row.place.adjacent) &&
                Array.isArray(row.place.connectors),
            ),
        ],
      ]), {
        "every room row is discriminated as a space": true,
        "and still carries what a room answers with": true,
      }, "room places retain their discriminant and content/relation fields");

    // The precondition the opening derivation rests on, asserted rather than
    // assumed: `separates` needs no empty case because a boundary citing no
    // region never reaches the schedule.
    const unaffiliated = AutoMovieEngineDrawing.deriveAutoMovieDrawingSchedule({
      environment: {
        ...environment,
        boundaries: environment.boundaries.map(
          (boundary: IAutoMovieBuiltBoundary): IAutoMovieBuiltBoundary =>
            boundary.id === "north" ? { ...boundary, spaces: [] } : boundary,
        ),
      },
      subject: "opening",
    });
    assert.ok(!unaffiliated.success, "a boundary that cites no region is refused before a schedule sees it");
    assert.equal(unaffiliated.value, null);
    assert.ok(unaffiliated.errors.some((finding) =>
      finding.path.endsWith("boundaries[0].spaces") &&
      finding.expected.includes("enclose one space or separate two")
    ));
  });
});

describe("AutoMovieEngineDrawing SVG sidecar", (): void => {
  /** The same view holding a different pen. */
  function withStyle(
    view: IAutoMovieDrawingView,
    style: IAutoMovieDrawingView["style"],
  ): IAutoMovieDrawingView {
    return { ...view, style };
  }

  /**
   * The sheet a person reads and the sidecar a machine reads are one file.
   *
   * Scale is honoured as drafting scale, so the arithmetic is checkable: at 1:50
   * one model metre is 20 page millimetres, the fixture plan is 10 m by 6 m, and
   * with a 10 mm margin on each side the sheet is exactly 220 mm by 140 mm. Page
   * y grows downward while the drawing's up axis grows upward, so the flip
   * happens once here and the top-left corner of the extent lands at the margin.
   *
   * Every mark carries what it came from. A line names its element, space, layer
   * and relation to the cut plane; a region names its logical space and cell; a
   * note names whether it resolved; and every gap the drawing declared is carried
   * through as its own marker, so a sheet cannot look complete while its own
   * report says it is not.
   *
   * Scenarios:
   *
   * 1. The sheet's size, viewBox and root attributes are the drawing's own scale and
   *    extent, to the millimetre.
   * 2. A line is placed by the scale and the flip, and carries the four attributes
   *    that make it addressable.
   * 3. Each role is stroked at its own authored weight, and only the dashed roles
   *    carry a dash pattern.
   * 4. A region, a measured opening, an unmeasured opening, a resolved dimension, a
   *    stale dimension, a resolved note and a stale note each emit their own
   *    element with their own status.
   * 5. Text is XML-escaped, so a note containing markup is a note and not markup.
   * 6. Every gap the drawing declared reaches the sheet.
   * 7. A drawing with nothing on it is a sheet of margins rather than a crash, and a
   *    sheet whose only content is a dimension and a note is sized to hold them
   *    instead of pushing them off the page.
   * 8. The same drawing serializes to the same bytes twice.
   * 9. A pen that does not belong to the drawing, and a pen with a bad weight, dash
   *    or text height, are each refused at their own message.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Derives and serializes the existing annotated atelier view; compares the complete root string and one cut-line string, observes role weights/dashes and selected region/opening/dimension/note/gap markers, literal XML escapes, blank/annotation-only page extents, null-attribute fallbacks, full repeated SVG strings and pen refusals.
   * @evidence contracts/development/testing.md#independent-expectations Scale fifty makes one model metre twenty page millimetres; the authored 10-by-6 extent plus two ten-millimetre margins gives 220 by 140. Literal endpoint/text/page strings, authored pen weights/dashes, empty-size strings and escape entities anchor serialization independently of the serializer; root digest and enumerated gaps are propagated from the derived drawing rather than independently recomputed.
   * @evidence contracts/development/common.md#meaningful-documentation Checks page dimensions, pen weights, line patterns, escaped annotation text and sidecar gaps in the serialized drawing. Exercises blank and annotation-only extents, stale targets and invalid formatting options.
   */
  test("the sheet a person reads and the sidecar a machine reads are one file", (): void => {
    const environment: IAutoMovieBuiltEnvironment = drawingEnvironment();
    const view: IAutoMovieDrawingView = drawingView({
      id: "sheet",
      depth: 1.3,
      overhead: 2.3,
      dimensions: [
        {
          id: "wall-length",
          from: {
            element: "north-wall",
            part: null,
            kind: "vertex",
            index: 0,
            count: null,
          },
          to: {
            element: "north-wall",
            part: null,
            kind: "vertex",
            index: 4,
            count: null,
          },
          measure: "world",
        },
        {
          id: "lost",
          from: {
            element: "no-such-wall",
            part: null,
            kind: "vertex",
            index: 0,
            count: null,
          },
          to: {
            element: "north-wall",
            part: null,
            kind: "vertex",
            index: 4,
            count: null,
          },
          measure: "page",
        },
      ],
      annotations: [
        {
          id: "note",
          text: 'blockwork <"fair-faced"> & sealed',
          target: {
            element: "north-wall",
            part: null,
            kind: "centroid",
            index: 0,
            count: null,
          },
        },
        {
          id: "lost-note",
          text: "pinned to nothing",
          target: {
            element: "no-such-wall",
            part: null,
            kind: "centroid",
            index: 0,
            count: null,
          },
        },
      ],
    });
    const drawing: IAutoMovieDrawing =
      AutoMovieEngineDrawing.deriveAutoMovieDrawing({
        environment,
        view,
      });
    const svg: string = AutoMovieEngineDrawing.autoMovieDrawingToSvg({
      drawing,
      view,
    });
    const lines: string[] = svg.split("\n");

    // 1. The sheet is the drawing at its own scale.
    assert.deepEqual(lines[0], '<svg xmlns="http://www.w3.org/2000/svg" width="220.000mm" height="140.000mm" ' +
        'viewBox="0 0 220.000 140.000" ' +
        'data-automovie-protocol="automovie.drawing.v1" data-automovie-view="sheet" ' +
        'data-automovie-environment="atelier" data-automovie-projection="plan" ' +
        'data-automovie-discipline="architectural" data-automovie-scale="50.000" ' +
        `data-automovie-digest="${drawing.digest}">`, "the sheet is the extent at 1:50 plus a margin on every side");
    assert.deepEqual(lines[lines.length - 1], "</svg>", "the document closes after its last mark");

    // 2-3. Lines.
    assert.deepEqual(lines.find(
        (line: string): boolean =>
          line.includes('data-owner="north-wall"') &&
          line.includes('data-role="cut"'),
      ), '  <line class="automovie-line" data-owner="north-wall" data-space="hall" ' +
        'data-layer="wall" data-role="cut" x1="10.000" y1="14.000" x2="10.000" ' +
        'y2="12.400" stroke="currentColor" stroke-width="0.500" />', "a cut line is placed by the scale and the flip, and says what drew it");
    assert.deepEqual(namedFacts([
        [
          "the four roles carry the four authored weights",
          (): boolean =>
            (
              [
                ["cut", "0.500"],
                ["projected", "0.250"],
                ["overhead", "0.180"],
                ["hidden", "0.130"],
              ] as const
            ).every(
              ([role, weight]:
                | readonly ["cut", "0.500"]
                | readonly ["projected", "0.250"]
                | readonly ["overhead", "0.180"]
                | readonly ["hidden", "0.130"]): boolean =>
                lines.some(
                  (line: string): boolean =>
                    line.includes(`data-role="${role}"`) &&
                    line.includes(`stroke-width="${weight}"`),
                ),
            ),
        ],
        [
          "overhead and hidden dash and cut and projected do not",
          (): boolean =>
            lines.some(
              (line: string): boolean =>
                line.includes('data-role="overhead"') &&
                line.includes('stroke-dasharray="3.000,1.500"'),
            ) &&
            lines.some(
              (line: string): boolean =>
                line.includes('data-role="hidden"') &&
                line.includes('stroke-dasharray="1.000,1.000"'),
            ) &&
            lines
              .filter(
                (line: string): boolean =>
                  line.includes('data-role="cut"') ||
                  line.includes('data-role="projected"'),
              )
              .every(
                (line: string): boolean =>
                  line.includes("stroke-dasharray") === false,
              ),
        ],
      ]), {
        "the four roles carry the four authored weights": true,
        "overhead and hidden dash and cut and projected do not": true,
      }, "each role is stroked at its own weight and only the dashed roles dash");

    // 4-6. Every other mark.
    assert.deepEqual(namedFacts([
        [
          "a region names its space, cell, kind, finish and exact area",
          (): boolean =>
            lines.some(
              (line: string): boolean =>
                line.startsWith('  <polygon class="automovie-region"') &&
                line.includes('data-space="hall"') &&
                line.includes('data-cell="hall-cell"') &&
                line.includes('data-kind="room"') &&
                line.includes('data-finish="plaster"') &&
                line.includes('data-area="60.000"'),
            ),
        ],
        [
          "a measured opening is drawn as its own void outline",
          (): boolean =>
            lines.some(
              (line: string): boolean =>
                line.startsWith('  <polygon class="automovie-opening"') &&
                line.includes('data-opening="oculus"') &&
                line.includes('data-basis="profile"') &&
                line.includes('data-width="0.600"') &&
                line.includes('data-height="0.600"'),
            ),
        ],
        [
          "an opening nothing proves is still carried, as an empty marker",
          (): boolean =>
            lines.some(
              (line: string): boolean =>
                line.startsWith('  <g class="automovie-opening"') &&
                line.includes('data-opening="vent"') &&
                line.includes('data-basis="none"') &&
                line.includes('data-width=""') &&
                line.includes('data-height=""'),
            ),
        ],
        [
          "a resolved dimension carries its measure and its value",
          (): boolean =>
            lines.some(
              (line: string): boolean =>
                line.startsWith('  <line class="automovie-dimension"') &&
                line.includes('data-id="wall-length"') &&
                line.includes('data-status="resolved"') &&
                line.includes('data-measure="world"') &&
                line.includes('data-value="6.000"'),
            ),
        ],
        [
          "a stale dimension carries its reason and no geometry",
          (): boolean =>
            lines.some(
              (line: string): boolean =>
                line.startsWith('  <g class="automovie-dimension"') &&
                line.includes('data-id="lost"') &&
                line.includes('data-status="stale"') &&
                line.includes("has no element") &&
                line.includes("x1=") === false,
            ),
        ],
        [
          "a resolved note emits its id, text height and text element closure",
          (): boolean =>
            lines.some(
              (line: string): boolean =>
                line.startsWith('  <text class="automovie-annotation"') &&
                line.includes('data-id="note"') &&
                line.includes('font-size="2.500"') &&
                line.endsWith("</text>"),
            ),
        ],
        [
          "a note containing markup is escaped into text, not into markup",
          (): boolean =>
            lines.some((line: string): boolean =>
              line.includes(
                ">blockwork &lt;&quot;fair-faced&quot;&gt; &amp; sealed</text>",
              ),
            ),
        ],
        [
          "a stale note emits a group with its id and stale status",
          (): boolean =>
            lines.some(
              (line: string): boolean =>
                line.startsWith('  <g class="automovie-annotation"') &&
                line.includes('data-id="lost-note"') &&
                line.includes('data-status="stale"'),
            ),
        ],
        [
          "every gap the drawing declared reaches the sheet",
          (): boolean =>
            drawing.gaps.every((gap: IAutoMovieDrawingGap): boolean =>
              lines.some(
                (line: string): boolean =>
                  line.startsWith('  <g class="automovie-gap"') &&
                  line.includes(`data-subject="${gap.subject}"`) &&
                  line.includes(`data-status="${gap.status}"`),
              ),
            ),
        ],
        [
          "an apostrophe in a declared reason is escaped rather than closing an attribute",
          (): boolean =>
            lines.some((line: string): boolean => line.includes("&apos;")),
        ],
      ]), {
        "a region names its space, cell, kind, finish and exact area": true,
        "a measured opening is drawn as its own void outline": true,
        "an opening nothing proves is still carried, as an empty marker": true,
        "a resolved dimension carries its measure and its value": true,
        "a stale dimension carries its reason and no geometry": true,
        "a resolved note emits its id, text height and text element closure": true,
        "a note containing markup is escaped into text, not into markup": true,
        "a stale note emits a group with its id and stale status": true,
        "every gap the drawing declared reaches the sheet": true,
        "an apostrophe in a declared reason is escaped rather than closing an attribute": true,
      }, "every mark carries the design record it was derived from");

    // 7. Existing extent/empty-attribute probes run before byte replay and refusals.
    {
        // 7. A sheet with nothing on it.
        const blankView: IAutoMovieDrawingView = drawingView({
          id: "blank",
          projection: "elevation",
          direction: { x: 0, y: 0, z: 1 },
          up: { x: 0, y: 1, z: 0 },
          elementKinds: ["nothing-of-this-kind"],
          spaces: ["roof-deck"],
        });
        const blank: string = AutoMovieEngineDrawing.autoMovieDrawingToSvg({
          drawing: AutoMovieEngineDrawing.deriveAutoMovieDrawing({
            environment,
            view: blankView,
          }),
          view: blankView,
        });
        assert.deepEqual([
            blank.startsWith(
              '<svg xmlns="http://www.w3.org/2000/svg" width="20.000mm" height="20.000mm"',
            ),
            blank
              .split("\n")
              .filter((line: string): boolean => line.includes("automovie-line"))
              .length,
          ], [true, 0], "a drawing with nothing on it is a sheet of margins");
        // A sheet whose only content is its own annotation is still that sheet's size.
        function slabFeature(
          kind: "vertex" | "centroid",
          index: number,
          element: string,
        ): {
          readonly element: string;
          readonly part: null;
          readonly kind: "vertex" | "centroid";
          readonly index: number;
          readonly count: null;
        } {
          return { element, part: null, kind, index, count: null } as const;
        }
        function noteOnly(element: string): IAutoMovieDrawingView {
          return drawingView({
            id: "note-only",
            // Nothing is drafted and no cell is sectioned, so the linework and the
            // regions contribute no extent at all and the annotation is the whole of
            // what the sheet has to hold.
            elementKinds: ["nothing-of-this-kind"],
            spaces: ["roof-deck"],
            dimensions: [
              {
                id: "slab-diagonal",
                from: slabFeature("vertex", 0, element),
                to: slabFeature("vertex", 7, element),
                measure: "page",
              },
            ],
            annotations: [
              {
                id: "slab-note",
                text: "screed",
                target: slabFeature("centroid", 0, element),
              },
            ],
          });
        }
        function noteOnlySheet(element: string): string[] {
          return AutoMovieEngineDrawing.autoMovieDrawingToSvg({
            drawing: AutoMovieEngineDrawing.deriveAutoMovieDrawing({
              environment,
              view: noteOnly(element),
            }),
            view: noteOnly(element),
          }).split("\n");
        }
        const annotated: string[] = noteOnlySheet("floor-slab");
        assert.deepEqual(namedFacts([
            [
              "the page is the annotated span at 1:50 plus a margin on every side",
              (): boolean =>
                annotated[0]!.startsWith(
                  '<svg xmlns="http://www.w3.org/2000/svg" width="220.000mm" height="140.000mm" viewBox="0 0 220.000 140.000"',
                ),
            ],
            [
              // The slab's far corners are page (0, 0) and (10, -6) and its centre is
              // page (5, -3); at 1:50 with a 10 mm margin those are the two ends of
              // the sheet's own diagonal and its middle. These assertions place the
              // dimension ends and note anchor, without measuring the glyph bounds.
              "the dimension runs corner to corner of the page it sized",
              (): boolean =>
                annotated.some(
                  (line: string): boolean =>
                    line.includes('data-id="slab-diagonal"') &&
                    line.includes(
                      'x1="10.000" y1="10.000" x2="210.000" y2="130.000"',
                    ),
                ),
            ],
            [
              "the note sits at the middle of that page",
              (): boolean =>
                annotated.some(
                  (line: string): boolean =>
                    line.includes('data-id="slab-note"') &&
                    line.includes('x="110.000" y="70.000"'),
                ),
            ],
            [
              "a target that resolves to nothing sizes nothing, so the sheet is margins",
              (): boolean =>
                noteOnlySheet("no-such-slab")[0]!.startsWith(
                  '<svg xmlns="http://www.w3.org/2000/svg" width="20.000mm" height="20.000mm"',
                ),
            ],
          ]), {
            "the page is the annotated span at 1:50 plus a margin on every side": true,
            "the dimension runs corner to corner of the page it sized": true,
            "the note sits at the middle of that page": true,
            "a target that resolves to nothing sizes nothing, so the sheet is margins": true,
          }, "a sheet whose only content is its annotation is sized to hold it");
        assert.deepEqual(namedFacts([
            [
              "a ceiling region names no finish and says so with an empty attribute",
              (): boolean => {
                const ceilingView: IAutoMovieDrawingView = drawingView({
                  id: "ceiling",
                  projection: "reflected-ceiling-plan",
                  origin: { x: 0, y: 3.05, z: 0 },
                  direction: { x: 0, y: 1, z: 0 },
                  up: { x: 0, y: 0, z: -1 },
                });
                return AutoMovieEngineDrawing.autoMovieDrawingToSvg({
                  drawing: AutoMovieEngineDrawing.deriveAutoMovieDrawing({
                    environment,
                    view: ceilingView,
                  }),
                  view: ceilingView,
                }).includes(
                  'data-space="roof-deck" data-cell="deck-cell" data-kind="roof-deck" data-finish=""',
                );
              },
            ],
            [
              "a line whose element belongs to no space carries an empty space",
              (): boolean => {
                const plainView: IAutoMovieDrawingView = drawingView({ id: "plain" });
                return AutoMovieEngineDrawing.autoMovieDrawingToSvg({
                  drawing: AutoMovieEngineDrawing.deriveAutoMovieDrawing({
                    environment: {
                      ...environment,
                      elements: environment.elements.map(
                        (element: IAutoMovieBuiltElement): IAutoMovieBuiltElement =>
                          element.id === "floor-slab"
                            ? { ...element, space: null }
                            : element,
                      ),
                    },
                    view: plainView,
                  }),
                  view: plainView,
                }).includes(
                  'data-owner="floor-slab" data-space="" data-layer="slab"',
                );
              },
            ],
          ]), {
            "a ceiling region names no finish and says so with an empty attribute": true,
            "a line whose element belongs to no space carries an empty space": true,
          }, "a region with no finish and a line in no space are written as empty, not omitted");
        assert.deepEqual(namedFacts([
            [
              "a hand-built stale dimension and note serialize without a reason",
              (): boolean => {
                const emitted: string = AutoMovieEngineDrawing.autoMovieDrawingToSvg({
                  drawing: {
                    ...drawing,
                    dimensions: [
                      {
                        id: "reasonless",
                        measure: "page",
                        status: "stale",
                        from: null,
                        to: null,
                        value: null,
                        reason: null,
                      },
                    ],
                    annotations: [
                      {
                        id: "reasonless-note",
                        text: "no reason given",
                        status: "stale",
                        at: null,
                        reason: null,
                      },
                    ],
                  },
                  view,
                });
                return (
                  emitted.includes(
                    '<g class="automovie-dimension" data-id="reasonless" data-status="stale" data-reason="" />',
                  ) &&
                  emitted.includes(
                    '<g class="automovie-annotation" data-id="reasonless-note" data-status="stale" data-reason="" />',
                  )
                );
              },
            ],
          ]), {
            "a hand-built stale dimension and note serialize without a reason": true,
          }, "a stale record that carries no reason writes an empty one, not the word null");
    }

    // 8. Determinism.
    assert.deepEqual(AutoMovieEngineDrawing.autoMovieDrawingToSvg({
        drawing: AutoMovieEngineDrawing.deriveAutoMovieDrawing({
          environment: drawingEnvironment(),
          view,
        }),
        view,
      }), svg, "the same drawing serializes to the same bytes twice");

    // 9. Refusals.
    assert.deepEqual(namedFacts([
        [
          "another view's pen is refused rather than silently applied",
          (): boolean =>
            throwsError(
              (): string =>
                AutoMovieEngineDrawing.autoMovieDrawingToSvg({
                  drawing,
                  view: drawingView({ id: "some-other-view" }),
                }),
              'drawing "sheet" cannot be drawn with the pen of view "some-other-view"',
            ),
        ],
        [
          "a zero stroke weight is refused at the role that carries it",
          (): boolean =>
            throwsError(
              (): string =>
                AutoMovieEngineDrawing.autoMovieDrawingToSvg({
                  drawing,
                  view: withStyle(view, {
                    ...drawingStyle(),
                    weights: { ...drawingStyle().weights, overhead: 0 },
                  }),
                }),
              "overhead stroke weight must be > 0, but was 0",
            ),
        ],
        [
          "a negative dash is refused at the role that carries it",
          (): boolean =>
            throwsError(
              (): string =>
                AutoMovieEngineDrawing.autoMovieDrawingToSvg({
                  drawing,
                  view: withStyle(view, {
                    ...drawingStyle(),
                    dashes: { ...drawingStyle().dashes, hidden: [1, -1] },
                  }),
                }),
              "hidden dash pattern must hold only numbers > 0, but held -1",
            ),
        ],
        [
          "a zero text height is refused",
          (): boolean =>
            throwsError(
              (): string =>
                AutoMovieEngineDrawing.autoMovieDrawingToSvg({
                  drawing,
                  view: withStyle(view, { ...drawingStyle(), textHeight: 0 }),
                }),
              "text height must be > 0, but was 0",
            ),
        ],
        [
          "a solid pen with no dash at all is accepted",
          (): boolean =>
            AutoMovieEngineDrawing.autoMovieDrawingToSvg({
              drawing,
              view: withStyle(view, {
                ...drawingStyle(),
                dashes: { cut: [], projected: [], overhead: [], hidden: [] },
              }),
            }).includes("stroke-dasharray") === false,
        ],
      ]), {
        "another view's pen is refused rather than silently applied": true,
        "a zero stroke weight is refused at the role that carries it": true,
        "a negative dash is refused at the role that carries it": true,
        "a zero text height is refused": true,
        "a solid pen with no dash at all is accepted": true,
      }, "a pen that is not this drawing's, or is not a pen, is refused");
  });
});

describe("AutoMovieEngineDrawing planar region hygiene", (): void => {
  const square: { x: number; y: number }[] = [
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 4, y: 4 },
    { x: 0, y: 4 },
  ];

  const crossing: { x: number; y: number }[] = [
    { x: 0, y: 0 },
    { x: 4, y: 4 },
    { x: 0, y: 4 },
    { x: 4, y: 0 },
    { x: 2, y: -1 },
  ];

  /**
   * Selected planar consumers share hygiene decisions while retaining their API
   * outcomes.
   *
   * The region boundary returns a message instead of repaired geometry; the
   * procedural region and the drawing triangulator throw it, and the footprint
   * decomposition answers no pieces rather than inventing a region.
   *
   * Scenarios:
   *
   * 1. A 4 m square less a 1 m square hole triangulates to area 15 over two rings,
   *    and the bare square draws as two triangles.
   * 2. A self-crossing ring is named by the boundary, thrown by both constructors,
   *    and decomposes into no footprint pieces; a valid square whose cached
   *    double area reads zero also yields none.
   * 3. An adjacent duplicate point, a hole touching the outer ring and a hole
   *    outside it are each refused by their own phrase.
   * 4. A two-point ring, a collinear ring and a spike are refused, a hole inside
   *    another hole is refused, while a redundant straight point and two disjoint
   *    holes are accepted.
   * 5. Drawing keeps its own short-ring diagnostic ahead of the shared boundary.
   * 6. Either winding of an L-shaped ring produces four counter-clockwise triangles
   *    whose signed areas sum to the independently authored 12 m2.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls planar hygiene, procedural/drawing triangulation and footprint decomposition for valid/invalid authored rings, checking area/ring/count output, shared refusal phrases versus query-safe empty pieces, diagnostic precedence and concave triangle orientation/area under either winding.
   * @evidence contracts/development/testing.md#independent-expectations A 4-by-4 outer less a one-by-one hole has area 15; a six-corner L is a 4-by-4 square less a 2-by-2 corner, so four triangles must have positive shoelace areas summing to 12. The cross-product area oracle operates on original input vertices and returned indices rather than reading a product area field; literal topology defects supply their expected refusal classes.
   * @evidence contracts/development/common.md#meaningful-documentation Holes subtract area and either winding yields oriented triangles. Crossings, duplicate or degenerate geometry and invalid hole relationships exercise the shared boundary and the drawing-specific diagnostic.
   */
  test("selected planar consumers share hygiene decisions while retaining their API outcomes", (): void => {
    const admitted = AutoMovieEnginePlanarRegion.triangulate({
        outer: square,
        holes: [
          [
            { x: 1, y: 1 },
            { x: 1, y: 2 },
            { x: 2, y: 2 },
            { x: 2, y: 1 },
          ],
        ],
      });
    assert.ok(admitted.success);
    const holed: IAutoMovieRegionTriangulation = admitted.value;
    assert.ok(test12ValuesClose(
        {
          area: holed.area,
          rings: holed.rings.length,
          triangles: holed.triangles.length > 0,
          drawing:
            drawnTriangles(square).length,
        },
        { area: 15, rings: 2, triangles: true, drawing: 2 },
      ), "a valid holed region remains constructible and drawing remains triangulable");

    const failure: string | null = AutoMovieEnginePlanarRegion.failure({
      outer: crossing,
    });
    assert.deepEqual(typeof failure === "string" && failure.includes("crosses itself"), true, "the canonical boundary names a self-crossing ring");
    const footprint: { outer: IAutoMovieFootprintRing; holes: never[] } = {
      outer: AutoMovieEngineSpace.footprintRing(
        crossing.map(
          (point: {
            x: number;
            y: number;
          }): { x: number; y: number; z: number } => ({
            x: point.x,
            y: 0,
            z: point.y,
          }),
        ),
      ),
      holes: [],
    };
    const rejected = AutoMovieEnginePlanarRegion.triangulate({ outer: crossing });
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    assert.deepEqual({
        procedural: rejected.errors.some(({ reason }) => reason.includes("crosses itself")),
        drawing: drawingTriangulationRefused(
          crossing,
          "crosses itself",
        ),
        footprint: AutoMovieEngineSpace.footprintConvexPieces(footprint).length,
        staleArea: AutoMovieEngineSpace.footprintConvexPieces({
          outer: {
            ...AutoMovieEngineSpace.footprintRing(
              square.map(
                (point: {
                  x: number;
                  y: number;
                }): { x: number; y: number; z: number } => ({
                  x: point.x,
                  y: 0,
                  z: point.y,
                }),
              ),
            ),
            doubleArea: 0,
          },
          holes: [],
        }).length,
      }, { procedural: true, drawing: true, footprint: 0, staleArea: 0 }, "constructors refuse the same defect while the query-safe footprint returns no invented pieces");

    assert.deepEqual({
        duplicate: AutoMovieEnginePlanarRegion.failure({
          outer: [square[0]!, square[1]!, square[1]!, square[2]!, square[3]!],
        })?.includes("repeats"),
        touchingHole: AutoMovieEnginePlanarRegion.failure({
          outer: square,
          holes: [
            [
              { x: 0, y: 1 },
              { x: 1, y: 1 },
              { x: 1, y: 2 },
              { x: 0, y: 2 },
            ],
          ],
        })?.includes("touch or cross"),
        outsideHole: AutoMovieEnginePlanarRegion.failure({
          outer: square,
          holes: [
            [
              { x: 5, y: 5 },
              { x: 6, y: 5 },
              { x: 6, y: 6 },
              { x: 5, y: 6 },
            ],
          ],
        })?.includes("must lie inside"),
      }, {
        duplicate: true,
        touchingHole: true,
        outsideHole: true,
      }, "adjacent-duplicate and ring-relation boundaries are refused");

    assert.deepEqual({
        short: AutoMovieEnginePlanarRegion.failure({
          outer: square.slice(0, 2),
        })?.includes("at least three"),
        areaFree: AutoMovieEnginePlanarRegion.failure({
          outer: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 2, y: 0 },
          ],
        })?.includes("encloses no area"),
        spike: AutoMovieEnginePlanarRegion.failure({
          outer: [
            { x: 0, y: 0 },
            { x: 2, y: 0 },
            { x: 1, y: 0 },
            { x: 1, y: 1 },
            { x: 0, y: 1 },
          ],
        })?.includes("doubles back"),
        redundantStraightPoint:
          AutoMovieEnginePlanarRegion.failure({
            outer: [
              { x: 0, y: 0 },
              { x: 1, y: 0 },
              { x: 2, y: 0 },
              { x: 2, y: 2 },
              { x: 0, y: 2 },
            ],
          }) === null,
        nested: AutoMovieEnginePlanarRegion.failure({
          outer: square,
          holes: [
            [
              { x: 0.5, y: 0.5 },
              { x: 0.5, y: 3.5 },
              { x: 3.5, y: 3.5 },
              { x: 3.5, y: 0.5 },
            ],
            [
              { x: 1, y: 1 },
              { x: 1, y: 2 },
              { x: 2, y: 2 },
              { x: 2, y: 1 },
            ],
          ],
        })?.includes("must lie outside"),
        disjoint:
          AutoMovieEnginePlanarRegion.failure({
            outer: square,
            holes: [
              [
                { x: 0.5, y: 0.5 },
                { x: 0.5, y: 1 },
                { x: 1, y: 1 },
                { x: 1, y: 0.5 },
              ],
              [
                { x: 3, y: 3 },
                { x: 3, y: 3.5 },
                { x: 3.5, y: 3.5 },
                { x: 3.5, y: 3 },
              ],
            ],
          }) === null,
      }, {
        short: true,
        areaFree: true,
        spike: true,
        redundantStraightPoint: true,
        nested: true,
        disjoint: true,
      }, "short, area-free, spiked, redundant, and nested rings keep distinct outcomes");

    assert.deepEqual(drawingTriangulationRefused(
        square.slice(0, 2),
        "needs at least 3 corners to triangulate",
      ), true, "drawing retains its established short-ring diagnostic");

    // An L of 4 x 4 less its 2 x 2 upper-right quarter has area 12. A clipper
    // that took the clockwise ring's convex corners for reflex ones would clip
    // the reflex corner as an ear, covering the missing quarter.
    const ell: { x: number; y: number }[] = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 4 },
      { x: 0, y: 4 },
    ];
    function tiling(ring: { x: number; y: number }[]): number[] {
      return drawnTriangles(ring).map(
        ([a, b, c]: [number, number, number]): number => {
          const p: { x: number; y: number } = ring[a]!;
          const q: { x: number; y: number } = ring[b]!;
          const r: { x: number; y: number } = ring[c]!;
          return ((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)) / 2;
        },
      );
    }
    assert.ok(test12ValuesClose(
        [ell, [...ell].reverse()].map(
          (ring: { x: number; y: number }[]): (number | boolean)[] => {
            const areas: number[] = tiling(ring);
            return [
              areas.length,
              areas.every((area: number): boolean => area > 0),
              areas.reduce((sum: number, area: number): number => sum + area, 0),
            ];
          },
        ),
        [
          [4, true, 12],
          [4, true, 12],
        ],
      ), "either winding of a concave ring has four counter-clockwise triangles totaling its area");
  });
});

describe("AutoMovieEngineDrawing.deriveAutoMovieDrawing", (): void => {
  /**
   * `deriveDrawing` derives one sheet from a built environment and a
   * view.
   *
   * Scenarios, on the authored atelier of a 10 x 6 m slab cut by a downward plan
   * at 1.2 m:
   *
   * 1. The sheet names its protocol, view, projection, scale and environment.
   * 2. The frame sits at the view origin (0, 1.2, 0).
   * 3. The same inputs give the same digest, and a different scale a different one.
   * 4. A view restricted to a space the design does not declare reports one
   *    `view-space-filter` gap, status `not-run`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the sheet identity and origin, repeatable and scale-sensitive digest, and status of an unknown space filter.
   * @evidence contracts/development/testing.md#behavioral-verification Passes prepared atelier and plan view records to Drawing.deriveAutoMovieDrawing and reads the identity, frame, digest and selected gap.
   * @evidence contracts/development/testing.md#independent-expectations The authored plan determines its declared identity and y = 1.2 m origin. The space ghost is absent and must have a not-run view-space-filter gap. Separate digest comparisons exercise sameness on repeated input and change at scale 100.
   */
  test("deriveDrawing derives one sheet from a built environment and a view", (): void => {
    const sheet: IAutoMovieDrawing =
      AutoMovieEngineDrawing.deriveAutoMovieDrawing({
        environment: drawingEnvironment(),
        view: drawingView(),
      });
    assert.deepEqual([
        sheet.protocol,
        sheet.view,
        sheet.projection,
        sheet.scale,
        sheet.environment,
      ], ["automovie.drawing.v1", "plan-ground", "plan", 50, "atelier"], "the echoed identity");
    assert.deepEqual(sheet.frame.origin, {
      x: 0,
      y: 1.2,
      z: 0,
    }, "the frame origin");
    assert.deepEqual(AutoMovieEngineDrawing.deriveAutoMovieDrawing({
        environment: drawingEnvironment(),
        view: drawingView(),
      }).digest, sheet.digest, "a stable digest");
    assert.ok(AutoMovieEngineDrawing.deriveAutoMovieDrawing({
        environment: drawingEnvironment(),
        view: drawingView({ scale: 100 }),
      }).digest !== sheet.digest, "a different scale, a different digest");
    const filtered: IAutoMovieDrawing =
      AutoMovieEngineDrawing.deriveAutoMovieDrawing({
        environment: drawingEnvironment(),
        view: drawingView({ spaces: ["ghost"] }),
      });
    assert.deepEqual(filtered.gaps
        .filter(
          (gap: IAutoMovieDrawingGap): boolean =>
            gap.subject === "view-space-filter",
        )
        .map((gap: IAutoMovieDrawingGap): string => gap.status), ["not-run"], "a dangling space filter");
  });
});

describe("AutoMovieEngineDrawing.autoMovieDrawingToSvg", (): void => {
  /** A 2 m x 1 m sheet at 1:50 with a cut and a hidden wall line and a note. */
  const SHEET: IAutoMovieDrawing = {
    version: 1,
    protocol: "automovie.drawing.v1",
    view: "plan-ground",
    projection: "plan",
    discipline: "architectural",
    scale: 50,
    environment: "atelier",
    frame: {
      origin: { x: 0, y: 1.2, z: 0 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 0, z: -1 },
      normal: { x: 0, y: 1, z: 0 },
    },
    extent: { min: { x: 0, y: 0 }, max: { x: 2, y: 1 } },
    lines: [
      {
        owner: "wall",
        space: null,
        layer: "walls",
        role: "cut",
        from: { x: 0, y: 0 },
        to: { x: 2, y: 0 },
      },
      {
        owner: "beam",
        space: "hall",
        layer: "beams",
        role: "hidden",
        from: { x: 0, y: 1 },
        to: { x: 2, y: 1 },
      },
    ],
    regions: [],
    openings: [],
    dimensions: [],
    annotations: [
      {
        id: "note",
        text: "A<B",
        status: "resolved",
        at: { x: 1, y: 0.5 },
        reason: null,
      },
    ],
    gaps: [],
    digest: "sha256:0",
  };

  /**
   * `drawingToSvg` writes a sheet as an SVG at the view's scale: 1000 /
   * scale millimetres per metre, a 10 mm margin, and y flipped so that up on the
   * page is up on the sheet.
   *
   * Scenarios, on a 2 m x 1 m sheet at 1:50 (20 mm per metre):
   *
   * 1. The page is 2 x 20 + 20 = 60 mm wide and 1 x 20 + 20 = 40 mm high.
   * 2. The cut line from (0, 0) to (2, 0) is drawn from (10, 30) to (50, 30) at the
   *    cut weight 0.5; the hidden line from (0, 1) to (2, 1) at y = 10 with its
   *    dash 1,1.
   * 3. The note at (1, 0.5) is at (30, 20) and its text is escaped.
   * 4. A view of another sheet, a stroke weight of zero and a text height of zero
   *    are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names scaled sheet dimensions, cut and hidden line styles, escaped note coordinates, and the view and style refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Calls Drawing.autoMovieDrawingToSvg with a literal two-line sheet and authored view, checks SVG content, then exercises mismatched view id and nonpositive style fields.
   * @evidence contracts/development/testing.md#independent-expectations The 1:50 scale gives 20 mm/m. With 10 mm margins the page is 60 by 40 mm, the world y values 0 and 1 map to y = 30 and 10, and the midpoint note maps to (30, 20). The authored cut weight, dash and escaped less-than character give literal text expectations.
   */
  test("drawingToSvg writes a sheet as an SVG at the view's scale: 1000 / scale millimetres per metre, a 10 mm margin, and y flipped so that up on the page is up on the sheet", (): void => {
    const view: IAutoMovieDrawingView = drawingView();
    const svg: string = AutoMovieEngineDrawing.autoMovieDrawingToSvg({
      drawing: SHEET,
      view,
    });
    assert.ok(svg.includes('width="60.000mm"') &&
        svg.includes('height="40.000mm"') &&
        svg.includes('viewBox="0 0 60.000 40.000"'), "the page");
    assert.ok(svg.includes(
        'x1="10.000" y1="30.000" x2="50.000" y2="30.000" stroke="currentColor" stroke-width="0.500"',
      ) &&
        svg.includes('x1="10.000" y1="10.000" x2="50.000" y2="10.000"') &&
        svg.includes('stroke-dasharray="1.000,1.000"'), "the lines");
    assert.ok(svg.includes('x="30.000" y="20.000"') && svg.includes(">A&lt;B</text>"), "the note");
    assert.ok(throwsError(
        (): string =>
          AutoMovieEngineDrawing.autoMovieDrawingToSvg({
            drawing: SHEET,
            view: { ...view, id: "other" },
          }),
        "cannot be drawn with the pen",
      ) &&
        throwsError(
          (): string =>
            AutoMovieEngineDrawing.autoMovieDrawingToSvg({
              drawing: SHEET,
              view: {
                ...view,
                style: {
                  ...view.style,
                  weights: { ...view.style.weights, cut: 0 },
                },
              },
            }),
          "stroke weight",
        ) &&
        throwsError(
          (): string =>
            AutoMovieEngineDrawing.autoMovieDrawingToSvg({
              drawing: SHEET,
              view: { ...view, style: { ...view.style, textHeight: 0 } },
            }),
          "text height",
        ), "refusals");
  });
});
