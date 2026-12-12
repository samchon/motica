import assert from "node:assert/strict";
import { nclose, throwsError, vclose } from "@automovie/config";
import type { IAutoMovieAssertWorldPlacements, IAutoMovieGroundQueryPoint, IAutoMovieModel, IAutoMovieVector3, IAutoMovieWorldBlock, IAutoMovieWorldGroundSample, IAutoMovieWorldHeightfield, IAutoMovieWorldLandmark, IAutoMovieWorldRamp, IAutoMovieWorldRoute, IAutoMovieWorldSurface } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEngineWorld } from "./AutoMovieEngineWorld";

test("world heightfield construction bakes a callback into a complete lattice", (): void => {
  const visited: IAutoMovieWorldHeightfield.IInput["origin"][] = [];
  const input: IAutoMovieWorldHeightfield.IInput = {
    id: "ridge",
    polygon: [
      { x: -4, z: -6 },
      { x: 4, z: -6 },
      { x: 4, z: -4 },
      { x: -4, z: -4 },
    ],
    origin: { x: -4, z: -6 },
    spacing: { x: 4, z: 2 },
    columns: 3,
    rows: 2,
    height: ({ x, z }): number => {
      visited.push({ x, z });
      return 2 * z + x / 4 + Math.abs(x) / 8;
    },
    walkable: true,
  };
  const field: IAutoMovieWorldSurface = AutoMovieEngineWorld.heightfield(input);
  const cells: readonly (readonly [number, number, number])[] = [
    [-4, -6, -12.5],
    [0, -6, -12],
    [4, -6, -10.5],
    [-4, -4, -8.5],
    [0, -4, -8],
    [4, -4, -6.5],
  ];
  assert.equal(
    visited.length === cells.length &&
      cells.every(
        ([x, z], at): boolean =>
          nclose(visited[at]!.x, x, 0) && nclose(visited[at]!.z, z, 0),
      ),
    true,
    "the callback is visited exactly once per cell in row-major world order",
  );
  assert.equal(
    field.height.kind === "heightfield" &&
      field.height.columns === 3 &&
      field.height.rows === 2 &&
      nclose(field.height.originX, -4, 0) &&
      nclose(field.height.originZ, -6, 0) &&
      nclose(field.height.spacingX, 4, 0) &&
      nclose(field.height.spacingZ, 2, 0) &&
      field.height.samples.length === cells.length &&
      field.height.samples.every((value, at): boolean =>
        nclose(value, cells[at]![2], 0),
      ),
    true,
    "the output lattice records the authored header and ordered heights",
  );
  const coarseOrigin: number = 2 ** 53;
  const rounded: IAutoMovieWorldSurface = AutoMovieEngineWorld.heightfield({
    ...input,
    origin: { x: coarseOrigin, z: -6 },
    spacing: { x: 3, z: 2 },
    height: ({ x }): number => x - coarseOrigin,
  });
  // Nearest-even rounds the first step of 3 m to 4 m at this origin.
  const offsets: readonly number[] = [0, 4, 6, 0, 4, 6];
  assert.equal(
    rounded.height.kind === "heightfield" &&
      rounded.height.samples.length === offsets.length &&
      rounded.height.samples.every((sample, index): boolean =>
        nclose(sample, offsets[index]!, 0),
      ),
    true,
    "each stored sample reflects the rounded world coordinate it was given",
  );

  const malformed: readonly [
    string,
    Partial<IAutoMovieWorldHeightfield.IInput>,
    string,
  ][] = [
    ["zero pitch", { spacing: { x: 0, z: 1 } }, "positive"],
    [
      "rounded-together X positions",
      { origin: { x: 2 ** 54, z: -6 }, spacing: { x: 1, z: 2 } },
      "positive representable spacing",
    ],
    ["one column", { columns: 1 }, "at least two sample"],
    ["fractional rows", { rows: 2.5 }, "at least two sample"],
  ];
  const invalidHeaders: string[] = [];
  for (const [label, fields, reason] of malformed) {
    let calls: number = 0;
    const refused: boolean = throwsError(
      () =>
        AutoMovieEngineWorld.heightfield({
          ...input,
          ...fields,
          height: (): number => {
            ++calls;
            return 0;
          },
        }),
      reason,
    );
    if (!refused || calls !== 0) invalidHeaders.push(label);
  }
  assert.deepEqual(
    invalidHeaders,
    [],
    "all malformed headers refuse before sampling",
  );

  let sampled: number = 0;
  const refused: boolean = throwsError(
    () =>
      AutoMovieEngineWorld.heightfield({
        ...input,
        height: ({ x, z }): number => {
          ++sampled;
          return x === 0 && z === -6 ? Number.MAX_VALUE * 2 : 0;
        },
      }),
    "overflowed height at column 1, row 0",
  );
  assert.equal(
    refused && sampled === 2,
    true,
    "the first overflowed result refuses at its cell and stops traversal",
  );

  const refusedLattice: ReturnType<typeof AutoMovieEngineWorld.prepareHeightfield> =
    AutoMovieEngineWorld.prepareHeightfield({ ...input, rows: 1, spacing: { x: 0, z: 1 } });
  assert.equal(refusedLattice.success, false);
  assert.equal(refusedLattice.value, null);
  assert.deepEqual(refusedLattice.errors.map(({ path }) => path), ["$input.spacing.x", "$input.rows"]);
});

describe("AutoMovieEngineWorld.assertPlacements", (): void => {
  /** A typed model reference for validation, which consumes only the box bounds. */
  const model: IAutoMovieModel = {
    id: "mass",
    name: null,
    origin: "generated",
    parts: [],
    skeleton: null,
    body: null,
    materials: [],
    asset: null,
  };

  /** A static occupied box with explicit world-space corners. */
  function box(
    id: string,
    min: IAutoMovieVector3,
    max: IAutoMovieVector3,
  ): IAutoMovieWorldBlock {
    return {
      id,
      kind: "building",
      model,
      node: {
        id,
        model: model.id,
        transform: {
          translation: {
            x: (min.x + max.x) / 2,
            y: (min.y + max.y) / 2,
            z: (min.z + max.z) / 2,
          },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
        },
        motion: null,
        pose: null,
      },
      bounds: { min, max },
    };
  }

  /** A flat, square support centered at (3, 3) in the world XZ plane. */
  function surface(
    id: string,
    half: number,
    height: number,
  ): IAutoMovieWorldSurface {
    return {
      id,
      polygon: [
        { x: 3 - half, z: 3 - half },
        { x: 3 + half, z: 3 - half },
        { x: 3 + half, z: 3 + half },
        { x: 3 - half, z: 3 + half },
      ],
      height: { kind: "constant", value: height },
      walkable: true,
    };
  }

  /**
   * World placement checks the support of box bases, route clearance, and
   * landmark access through either walkable terrain or a route.
   *
   * Scenarios:
   *
   * 1. A flat ground and a raised platform support the corresponding bases.
   * 2. A landmark on a ground edge and a landmark on a route each pass.
   * 3. Overlap, overhang, a float, widened route obstruction and an unreachable
   *    landmark each produce their own refusal.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes two supported base heights, access at a ground edge or along a route, and five distinct reasons to refuse placement.
   * @evidence contracts/development/testing.md#behavioral-verification Passes explicit box bounds, support polygons, route segments, and landmarks to `AutoMovieEngineWorld.assertPlacements`. The valid arrangements complete and each isolated contradiction throws its expected diagnostic.
   * @evidence contracts/development/testing.md#independent-expectations The block spans X and Z from 2 to 4 m, so a square support from 2.5 to 3.5 m misses its corners. The elevated base at 1 m needs the platform. The road at Z 0 clears the block with its 1 m padding, while Z 1.25 enters the padded footprint starting at Z 1. The point at X 11 is exactly on the ground's edge.
   */
  test("world placement checks the support of box bases, route clearance, and landmark access through either walkable terrain or a route", (): void => {
    const a: IAutoMovieWorldBlock = box(
      "house",
      { x: 2, y: 0, z: 2 },
      { x: 4, y: 2, z: 4 },
    );
    const b: IAutoMovieWorldBlock = box(
      "wall",
      { x: 6, y: 0, z: 2 },
      { x: 7, y: 2, z: 4 },
    );
    const elevated: IAutoMovieWorldBlock = box(
      "deck-house",
      { x: 2, y: 1, z: 2 },
      { x: 4, y: 3, z: 4 },
    );
    const ground: IAutoMovieWorldSurface = surface("ground", 8, 0);
    const platform: IAutoMovieWorldSurface = surface("platform", 2, 1);
    const road: IAutoMovieWorldRoute = {
      id: "road",
      waypoints: [
        { x: 0, z: 0 },
        { x: 3, z: 0 },
        { x: 8, z: 0 },
      ],
      allowedFormationWidth: 2,
    };
    const mark: IAutoMovieWorldLandmark = {
      id: "square",
      position: { x: 3, y: 0, z: 3 },
      radius: 0,
      meaning: "A point claimed by ground or a route.",
    };
    const empty: IAutoMovieAssertWorldPlacements.IInput = {
      blocks: [],
      surfaces: [],
      routes: [],
      landmarks: [],
    };
    AutoMovieEngineWorld.assertPlacements({
      blocks: [a, b],
      surfaces: [ground],
      routes: [road],
      landmarks: [mark],
    });
    AutoMovieEngineWorld.assertPlacements({
      ...empty,
      blocks: [elevated],
      surfaces: [ground, platform],
    });
    AutoMovieEngineWorld.assertPlacements({
      ...empty,
      surfaces: [ground],
      landmarks: [{ ...mark, position: { x: 11, y: 0, z: 3 } }],
    });
    AutoMovieEngineWorld.assertPlacements({
      ...empty,
      routes: [road],
      landmarks: [{ ...mark, position: { x: 3, y: 0, z: 0 } }],
    });

    const rejected: readonly [IAutoMovieAssertWorldPlacements.IInput, string][] =
      [
        [
          { ...empty, blocks: [a, { ...a, id: "overlap" }], surfaces: [ground] },
          "overlap",
        ],
        [
          { ...empty, blocks: [a], surfaces: [surface("tiny", 0.5, 0)] },
          "floats or lacks a supporting surface",
        ],
        [
          { ...empty, blocks: [elevated], surfaces: [ground] },
          "floats or lacks a supporting surface",
        ],
        [
          {
            ...empty,
            blocks: [a],
            surfaces: [ground],
            routes: [
              {
                ...road,
                waypoints: [
                  { x: 0, z: 1.25 },
                  { x: 8, z: 1.25 },
                ],
              },
            ],
          },
          "is blocked by",
        ],
        [
          {
            ...empty,
            blocks: [a],
            surfaces: [ground],
            routes: [
              {
                ...road,
                waypoints: [
                  { x: 0, z: 0 },
                  { x: 1, z: 1 },
                ],
              },
            ],
          },
          "is blocked by",
        ],
        [{ ...empty, landmarks: [mark] }, "is unreachable from walkable terrain"],
      ];
    for (const [input, error] of rejected)
      assert.ok(throwsError(() => AutoMovieEngineWorld.assertPlacements(input), error), `the invalid placement ${input.blocks[0]?.id ?? input.landmarks[0]?.id} ${error}`);
  });
});

describe("AutoMovieEngineWorld.block", (): void => {
  /**
   * A grounded block supplies exact occupied bounds and a matching placed box.
   *
   * Scenarios:
   *
   * 1. Width, height and depth determine the model, center and all six bounds.
   * 2. Zero size, collapsed float geometry or invalid color refuses.
   * 3. The box bounds agree with the translated shape even when its represented
   *    center and top round. A center that lands on an exterior face or moves the
   *    bottom beyond contact precision refuses.
   * 4. A decimal base remains admissible when rounding moves it only one ulp.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the placed model and bounds for ordinary, coarse-coordinate, and decimal bases, plus invalid geometry and color.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `AutoMovieEngineWorld.block` with authored records and reads its box size, model and material links, node center, and world bounds. Each invalid size, offset, or color is checked separately against its diagnostic.
   * @evidence contracts/development/testing.md#independent-expectations A 3 by 4 by 5 m box with base (8, 1, 8) has center (8, 3, 8) and corners (6.5, 1, 5.5) and (9.5, 5, 10.5). Binary64 rounding at 2^53 puts the center of the 6 m box at base plus 4 and its top at base plus 8. At 2^54 the 1 m width cannot separate its edges. The 0.3 m base shifts by one unit in its last place when reconstructed from the represented center 0.4.
   */
  test("A grounded block supplies exact occupied bounds and a matching placed box", (): void => {
    const input: IAutoMovieWorldBlock.IInput = {
      id: "house",
      kind: "building",
      base: { x: 8, y: 1, z: 8 },
      size: { x: 3, y: 4, z: 5 },
      color: "#665544",
    };
    const block: IAutoMovieWorldBlock = AutoMovieEngineWorld.block(input);
    const part: IAutoMovieWorldBlock["model"]["parts"][number] | undefined =
      block.model.parts[0];
    const geometry:
      | IAutoMovieWorldBlock["model"]["parts"][number]["geometry"]
      | undefined = part?.geometry;
    assert.ok(block.model.parts.length === 1 &&
        block.model.skeleton === null &&
        block.model.materials.length === 1 &&
        part?.material === block.model.materials[0]!.id &&
        geometry?.type === "primitive" &&
        geometry.shape.type === "box" &&
        nclose(geometry.shape.width, 3, 0) &&
        nclose(geometry.shape.height, 4, 0) &&
        nclose(geometry.shape.depth, 5, 0), "one skeletonless box has the authored dimensions");
    assert.ok(block.id === "house" &&
        block.node.id === "house" &&
        block.node.model === block.model.id &&
        block.model.id.endsWith(":house") &&
        vclose(block.node.transform.translation, { x: 8, y: 3, z: 8 }, 0) &&
        vclose(block.bounds.min, { x: 6.5, y: 1, z: 5.5 }, 0) &&
        vclose(block.bounds.max, { x: 9.5, y: 5, z: 10.5 }, 0), "the node links its model and the occupied bounds start at the base");
    const highBase: number = 2 ** 53;
    const high: IAutoMovieWorldBlock = AutoMovieEngineWorld.block({
      ...input,
      base: { ...input.base, y: highBase },
      size: { ...input.size, y: 6 },
    });
    // A 3 m half-height puts the represented center at base + 4. Moving
    // 3 m either way from there rounds to base and base + 8 respectively.
    assert.ok(nclose(high.node.transform.translation.y, highBase + 4, 0) &&
        nclose(high.bounds.min.y, highBase, 0) &&
        nclose(high.bounds.max.y, highBase + 8, 0), "the upper envelope follows the actual high box translation");
    const decimal: IAutoMovieWorldBlock = AutoMovieEngineWorld.block({
      ...input,
      base: { ...input.base, y: 0.3 },
      size: { ...input.size, y: 0.2 },
    });
    assert.ok(nclose(decimal.node.transform.translation.y, 0.4, 0) &&
        nclose(decimal.bounds.min.y, 0.3 + 2 ** -54, 0) &&
        nclose(decimal.bounds.max.y, 0.5, 0), "decimal rounding keeps the box grounded within contact precision");

    const invalid: readonly [Partial<IAutoMovieWorldBlock.IInput>, string][] = [
      [{ size: { x: 0, y: 4, z: 5 } }, "size.x must be positive"],
      [
        { base: { x: 2 ** 54, y: 1, z: 8 }, size: { x: 1, y: 4, z: 5 } },
        "representable positive distance",
      ],
      [
        { base: { ...input.base, y: highBase }, size: { ...input.size, y: 2 } },
        "representable center",
      ],
      [
        {
          base: { ...input.base, y: highBase + 2 },
          size: { ...input.size, y: 6 },
        },
        "bottom within",
      ],
      [{ color: "white" }, "color must be #RRGGBB"],
    ];
    for (const [fields, message] of invalid)
      assert.ok(throwsError(
          () => AutoMovieEngineWorld.block({ ...input, ...fields }),
          message,
        ), message);
  });
});

describe("AutoMovieEngineWorld.ramp", (): void => {
  /**
   * A ramp's rectangular footprint and plane come from its authored centerline.
   *
   * Scenarios:
   *
   * 1. A Z-directed ramp has the four expected corners and the requested rise.
   * 2. Coincident endpoints or zero width independently refuse.
   * 3. Power-of-two centerlines retain their width and unit rise when squared
   *    separation would overflow or underflow.
   * 4. A footprint lost to rounding or an overflowing end height refuses.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the footprint, plane, extreme spans, and separate geometry and height refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the ramp builder with typed centerlines and checks its walkable flag, corners, and plane coefficients. Degenerate endpoints and width, rounded-away width, and an overflowing top are checked as distinct invalid inputs.
   * @evidence contracts/development/testing.md#independent-expectations A 4 m width centered at X -4 has sides at -6 and -2. A 2 m rise over 8 m from Z -4 sets the Z slope to 0.25 and origin height to 1 m. The 2^-800 and 2^800 X spans with a unit rise have exact reciprocal slopes and a 2 m width at Z ±1.
   */
  test("A ramp's rectangular footprint and plane come from its authored centerline", (): void => {
    const input: IAutoMovieWorldRamp.IInput = {
      id: "ramp",
      from: { x: -4, z: -4 },
      to: { x: -4, z: 4 },
      width: 4,
      baseHeight: 0,
      rise: 2,
      walkable: true,
    };
    const ramp: IAutoMovieWorldSurface = AutoMovieEngineWorld.ramp(input);
    const corners: readonly (readonly [number, number])[] = [
      [-6, -4],
      [-6, 4],
      [-2, 4],
      [-2, -4],
    ];
    assert.ok(ramp.walkable &&
        ramp.polygon.length === corners.length &&
        corners.every(
          ([x, z], index): boolean =>
            nclose(ramp.polygon[index]!.x, x, 0) &&
            nclose(ramp.polygon[index]!.z, z, 0),
        ) &&
        ramp.height.kind === "plane" &&
        nclose(ramp.height.slopeX, 0, 0) &&
        nclose(ramp.height.slopeZ, 0.25, 0) &&
        nclose(ramp.height.originHeight, 1, 0), "the ramp has the specified corners, slope and origin height");
    for (const span of [2 ** -800, 2 ** 800]) {
      const extreme: IAutoMovieWorldSurface = AutoMovieEngineWorld.ramp({
        ...input,
        from: { x: 0, z: 0 },
        to: { x: span, z: 0 },
        width: 2,
        rise: 1,
      });
      assert.ok(extreme.height.kind === "plane" &&
          nclose(extreme.height.originHeight, 0, 0) &&
          nclose(extreme.height.slopeX, 1 / span, 0) &&
          nclose(extreme.height.slopeZ, 0, 0) &&
          extreme.polygon.length === 4 &&
          nclose(extreme.polygon[0]!.z, 1, 0) &&
          nclose(extreme.polygon[1]!.x, span, 0) &&
          nclose(extreme.polygon[1]!.z, 1, 0) &&
          nclose(extreme.polygon[2]!.z, -1, 0) &&
          nclose(extreme.polygon[3]!.z, -1, 0), `centerline ${span} retains its exact width and reciprocal slope`);
    }

    for (const [label, overrides] of [
      ["coincident endpoints", { to: input.from }],
      ["zero width", { width: 0 }],
    ] satisfies readonly [string, Partial<IAutoMovieWorldRamp.IInput>][])
      assert.ok(throwsError(
          () => AutoMovieEngineWorld.ramp({ ...input, ...overrides }),
          "distinct endpoints a representable distance apart",
        ), label);
    for (const [label, overrides] of [
      [
        "the width rounds away at both endpoints",
        { from: { x: 2 ** 55, z: -4 }, to: { x: 2 ** 55, z: 4 } },
      ],
      ["the top height overflows", { baseHeight: 2 ** 1023, rise: 2 ** 1023 }],
    ] satisfies readonly [string, Partial<IAutoMovieWorldRamp.IInput>][])
      assert.ok(throwsError(
          () => AutoMovieEngineWorld.ramp({ ...input, ...overrides }),
          "requires representable footprint",
        ), label);
  });
});

describe("AutoMovieEngineWorld prepared surface heights", (): void => {
  /* Compare paired hits with independently known heights and gradients. */
  function checkHits(
    surfaces: readonly IAutoMovieWorldSurface[],
    queries: readonly (readonly [
      title: string,
      point: IAutoMovieGroundQueryPoint,
      height: number,
      slopeX: number,
      slopeZ: number,
    ])[],
  ): void {
    const sample: ReturnType<typeof AutoMovieEngineWorld.prepareGroundSample> =
      AutoMovieEngineWorld.prepareGroundSample(surfaces);
    const groundHeight: ReturnType<
      typeof AutoMovieEngineWorld.prepareGroundHeight
    > = AutoMovieEngineWorld.prepareGroundHeight(surfaces);
    for (const [title, point, height, slopeX, slopeZ] of queries) {
      const result: IAutoMovieWorldGroundSample | null = sample(point);
      const length: number = Math.hypot(slopeX, 1, slopeZ);
      assert.ok(result !== null &&
          nclose(result.height, height, 0) &&
          nclose(groundHeight(point) ?? NaN, height, 0) &&
          result.normal !== null &&
          nclose(result.normal.x, -slopeX / length, 1e-12) &&
          nclose(result.normal.y, 1 / length, 1e-12) &&
          nclose(result.normal.z, -slopeZ / length, 1e-12), title);
    }
  }

  /**
   * Prepared world readers sample height rules and select ground in authored order.
   *
   * Scenarios:
   *
   * 1. An offset lattice interpolates on both axes and clamps at the edges.
   * 2. Constant, plane, and incomplete heightfield records return known heights.
   * 3. Ground selection retains declaration order, edges, corners and absence.
   * 4. A rounded sample position reads its own height, and the intervals on either
   *    side interpolate over their represented widths.
   * 5. Cancellation at a large offset can misidentify a cell. Opposite finite
   *    extreme samples still interpolate to zero at their center.
   * 6. Ground hits pair height and the selected cell's normal at overlap, lattice
   *    seams, clamped axes, and rounded sample positions.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names constant, planar, and lattice reads, clamping, missing samples, precision cases, and first-containing ground selection.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares `prepareSurfaceHeight`, `prepareGroundSurface`, `prepareGroundHeight` and `prepareGroundSample` readers from typed resident records. Only the query point varies within each prepared case. Queries exercise clamping, missing samples, large magnitudes, overlap order, seams, footprint edges and absent ground.
   * @evidence contracts/development/testing.md#independent-expectations The (-4, -6) grid with 10 m pitches and samples 0, 1, 4, and 10 has center 3.75, partial derivatives 0.35 and 0.65, and edge means 0.5 and 2. Opposite finite extremes cancel at the midpoint. The represented knot offsets around 2^53 give heights 18, 6, 11, and 40. At X -11/8 the local cell fraction rounds to 1 - 2^-53, yielding 2^53 - 1.
   */
  test("prepared world readers sample height rules and select ground in authored order", (): void => {
    const flat: IAutoMovieWorldSurface = {
      id: "floor",
      polygon: [
        { x: -8, z: -8 },
        { x: 8, z: -8 },
        { x: 8, z: 8 },
        { x: -8, z: 8 },
      ],
      height: { kind: "constant", value: 2.5 },
      walkable: true,
    };
    const ramp: IAutoMovieWorldSurface = {
      ...flat,
      id: "ramp",
      height: { kind: "plane", originHeight: 1, slopeX: 0, slopeZ: 0.5 },
    };
    const asymmetric: IAutoMovieWorldSurface = {
      ...flat,
      id: "lattice",
      height: {
        kind: "heightfield",
        originX: -4,
        originZ: -6,
        spacingX: 10,
        spacingZ: 10,
        columns: 2,
        rows: 2,
        samples: [0, 1, 4, 10],
      },
    };
    const sparse: IAutoMovieWorldSurface = {
      ...asymmetric,
      id: "sparse",
      height: {
        kind: "heightfield",
        originX: 0,
        originZ: 0,
        spacingX: 10,
        spacingZ: 10,
        columns: 2,
        rows: 2,
        samples: [3],
      },
    };
    const limit: number = Number.MAX_VALUE;
    const opposing: IAutoMovieWorldSurface = {
      ...asymmetric,
      id: "opposing",
      height: {
        kind: "heightfield",
        originX: 0,
        originZ: 0,
        spacingX: 1,
        spacingZ: 1,
        columns: 2,
        rows: 2,
        samples: [-limit, limit, -limit, limit],
      },
    };
    // The binary64 spacing at 2^53 m is two metres. A three-metre pitch
    // rounds to opposite sides of its midpoint on the two offset axes.
    const coarseOrigin: number = 2 ** 53;
    const rounded: IAutoMovieWorldSurface = {
      ...asymmetric,
      id: "rounded-knots",
      height: {
        kind: "heightfield",
        originX: coarseOrigin,
        originZ: coarseOrigin + 2,
        spacingX: 3,
        spacingZ: 3,
        columns: 3,
        rows: 3,
        samples: [0, 12, 24, 6, 18, 30, 16, 28, 40],
      },
    };
    // The first four world knots are -2^53, -2^52, -1, and 2^52 - 2.
    // At -11/8, subtracting the global origin rounds to 2^53 - 1 and
    // estimates cell 2 even though the query is in cell 1. The local
    // fraction is (2^52 - 1.5) / (2^52 - 1), rounded to 1 - 2^-53.
    const correctedCell: IAutoMovieWorldSurface = {
      ...asymmetric,
      id: "rounded-cell-estimate",
      height: {
        kind: "heightfield",
        originX: -coarseOrigin,
        originZ: 0,
        spacingX: 2 ** 52 - 0.5,
        spacingZ: 1,
        columns: 4,
        rows: 2,
        samples: [0, 0, coarseOrigin, 0, 0, 0, coarseOrigin, 0],
      },
    };
    const cases: readonly [
      IAutoMovieWorldSurface,
      readonly (readonly [number, number, number])[],
    ][] = [
      [
        asymmetric,
        [
          [-4, -6, 0],
          [6, -6, 1],
          [-4, 4, 4],
          [6, 4, 10],
          [1, -1, 3.75],
          [-4, -1, 2],
          [1, -6, 0.5],
          [-19, -21, 0],
          [21, 19, 10],
          [-19, -1, 2],
          [1, -21, 0.5],
          [21, -6, 1],
          [-4, -21, 0],
          [-19, 19, 4],
        ],
      ],
      [
        flat,
        [
          [3, -3, 2.5],
          [-1, 4, 2.5],
        ],
      ],
      [
        ramp,
        [
          [0, 0, 1],
          [0, 10, 6],
          [2, 5, 3.5],
        ],
      ],
      [
        sparse,
        [
          [0, 0, 3],
          [10, 10, 0],
          [5, 0, 1.5],
        ],
      ],
      [
        opposing,
        [
          [0, 0, -limit],
          [1, 0, limit],
          [0.5, 0.5, 0],
        ],
      ],
      [
        rounded,
        [
          [coarseOrigin + 4, coarseOrigin + 4, 18],
          [coarseOrigin + 2, coarseOrigin + 2, 6],
          [coarseOrigin, coarseOrigin + 6, 11],
          [coarseOrigin + 8, coarseOrigin + 10, 40],
        ],
      ],
      [correctedCell, [[-11 / 8, 0, coarseOrigin - 1]]],
    ];
    for (const [surface, queries] of cases) {
      const height: ReturnType<typeof AutoMovieEngineWorld.prepareSurfaceHeight> =
        AutoMovieEngineWorld.prepareSurfaceHeight(surface);
      for (const [x, z, expected] of queries)
        assert.ok(nclose(height({ x, z }), expected, 0), `${surface.id} at (${x}, ${z})`);
    }

    const step: IAutoMovieWorldSurface = {
      ...flat,
      id: "step",
      polygon: [
        { x: -2, z: -2 },
        { x: 2, z: -2 },
        { x: 2, z: 2 },
        { x: -2, z: 2 },
      ],
      height: { kind: "constant", value: 1.5 },
    };
    const stepFirst: readonly IAutoMovieWorldSurface[] = [step, flat];
    const stepFirstSurface: ReturnType<
      typeof AutoMovieEngineWorld.prepareGroundSurface
    > = AutoMovieEngineWorld.prepareGroundSurface(stepFirst);
    const flatFirstSurface: ReturnType<
      typeof AutoMovieEngineWorld.prepareGroundSurface
    > = AutoMovieEngineWorld.prepareGroundSurface([flat, step]);
    const stepFirstHeight: ReturnType<
      typeof AutoMovieEngineWorld.prepareGroundHeight
    > = AutoMovieEngineWorld.prepareGroundHeight(stepFirst);
    const origin: IAutoMovieGroundQueryPoint = { x: 0, z: 0 };
    assert.ok(stepFirstSurface(origin) === step &&
        flatFirstSurface(origin) === flat &&
        nclose(stepFirstHeight(origin) ?? NaN, 1.5, 0), "the first declared containing surface supplies the height");
    const stepOnly: readonly IAutoMovieWorldSurface[] = [step];
    const stepSurface: ReturnType<
      typeof AutoMovieEngineWorld.prepareGroundSurface
    > = AutoMovieEngineWorld.prepareGroundSurface(stepOnly);
    const stepHeight: ReturnType<
      typeof AutoMovieEngineWorld.prepareGroundHeight
    > = AutoMovieEngineWorld.prepareGroundHeight(stepOnly);
    const emptyHeight: ReturnType<
      typeof AutoMovieEngineWorld.prepareGroundHeight
    > = AutoMovieEngineWorld.prepareGroundHeight([]);
    const uncovered: IAutoMovieGroundQueryPoint = { x: 40, z: 0 };
    assert.ok(stepSurface({ x: 2, z: 0 }) === step &&
        stepSurface({ x: -2, z: 2 }) === step &&
        stepSurface(uncovered) === null &&
        stepHeight(uncovered) === null &&
        emptyHeight(origin) === null, "an edge and corner count as ground, while absence stays null");

    checkHits(
      [step, ramp],
      [["first surface at an overlapping edge", { x: 2, z: 2 }, 1.5, 0, 0]],
    );
    checkHits(
      [ramp, step],
      [["reversed order at the same edge", { x: 2, z: 2 }, 2, 0, 0.5]],
    );
    checkHits(
      [asymmetric],
      [
        [
          "bilinear partials at the cell centre",
          { x: 1, z: -1 },
          3.75,
          0.35,
          0.65,
        ],
        ["constant extension over a clamped X axis", { x: -5, z: -1 }, 2, 0, 0.4],
      ],
    );

    const seamed: IAutoMovieWorldSurface = {
      ...asymmetric,
      id: "lattice-seam",
      height: {
        kind: "heightfield",
        originX: -4,
        originZ: -6,
        spacingX: 2,
        spacingZ: 2,
        columns: 3,
        rows: 2,
        samples: [0, 2, 8, 2, 4, 10],
      },
    };
    checkHits(
      [seamed],
      [
        ["the cell before the seam", { x: -3, z: -5 }, 2, 1, 1],
        ["the selected cell at the seam", { x: -2, z: -5 }, 3, 3, 1],
        ["the interior normal at the lattice edge", { x: 0, z: -5 }, 9, 3, 1],
        ["the constant extension beyond that edge", { x: 1, z: -5 }, 9, 0, 1],
      ],
    );

    const worldRounded: IAutoMovieWorldSurface = {
      ...rounded,
      polygon: [
        { x: coarseOrigin, z: coarseOrigin + 2 },
        { x: coarseOrigin + 8, z: coarseOrigin + 2 },
        { x: coarseOrigin + 8, z: coarseOrigin + 10 },
        { x: coarseOrigin, z: coarseOrigin + 10 },
      ],
    };
    checkHits(
      [worldRounded],
      [
        [
          "partials use represented widths",
          { x: coarseOrigin + 2, z: coarseOrigin + 2 },
          6,
          3,
          3,
        ],
      ],
    );

    const extremeSample: ReturnType<
      typeof AutoMovieEngineWorld.prepareGroundSample
    > = AutoMovieEngineWorld.prepareGroundSample([opposing]);
    const steep: IAutoMovieWorldGroundSample | null =
      extremeSample({ x: 0.5, z: 0.5 });
    assert.ok(steep !== null &&
        nclose(steep.height, 0, 0) &&
        steep.normal !== null &&
        nclose(steep.normal.x, -1, 0) &&
        nclose(steep.normal.y, 0.5 / limit, 0) &&
        nclose(steep.normal.z, 0, 0), "opposite extreme samples still give a finite upward normal");
    const stepSample: ReturnType<
      typeof AutoMovieEngineWorld.prepareGroundSample
    > = AutoMovieEngineWorld.prepareGroundSample(stepOnly);
    assert.deepEqual(stepSample(uncovered), null, "an uncovered point has no height or normal");
  });
});
