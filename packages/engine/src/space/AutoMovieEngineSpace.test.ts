import assert from "node:assert/strict";
import { nclose, throwsError, vclose } from "@automovie/config";
import { type AutoMovieRingPlacement, IAutoMovieAffordance, type IAutoMovieFootprintRing, type IAutoMovieFormationPlacement, IAutoMoviePreparedSpace, IAutoMovieQuaternion, IAutoMovieSpace, IAutoMovieSurface, IAutoMovieTransform, IAutoMovieVector3, IAutoMovieWorldSurface } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEngineStage } from "../film/AutoMovieEngineStage";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { makeScriptWrite } from "../internal/test/engine/makeScriptWrite";
import { makeStagingWrite } from "../internal/test/engine/makeStagingWrite";
import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEnginePopulationFormation } from "../populationRuntime/AutoMovieEnginePopulationFormation";
import { AutoMovieEngineProductionValidation } from "../validation/AutoMovieEngineProductionValidation";
import { AutoMovieEngineSpace } from "./AutoMovieEngineSpace";
import { AutoMovieEngineWorld } from "./AutoMovieEngineWorld";

describe("AutoMovieEngineSpace", (): void => {
  test("plan area uses the prepared rings' signed double areas", (): void => {
    function ring(doubleArea: number): IAutoMovieFootprintRing {
      return {
        points: [],
        plan: [],
        doubleArea,
      };
    }
    assert.deepEqual(
      AutoMovieEngineSpace.footprintArea({ outer: ring(-24), holes: [ring(2)] }),
      11,
      "a ring with a hole",
    );
    assert.deepEqual(
      AutoMovieEngineSpace.footprintArea({ outer: ring(24), holes: [] }),
      12,
      "no hole",
    );
  });

  test("classify a footprint with a prepared edge pass and a live planar fallback", (): void => {
    function point(x: number, z: number): IAutoMovieVector3 {
      return { x, y: 0, z };
    }
    const ring: IAutoMovieFootprintRing = AutoMovieEngineSpace.footprintRing([
      point(0, 0),
      point(2, 0),
      point(2, 2),
      point(0, 2),
    ]);
    const placement: (x: number, z: number) => AutoMovieRingPlacement =
      AutoMovieEngineSpace.prepareFootprintRingPlacement(ring);
    const queries: readonly [number, number, AutoMovieRingPlacement][] = [
      [-0, 1, "boundary"],
      [-0.5e-9, 1, "boundary"],
      [-2e-9, 1, "outside"],
      [1, -10, "outside"],
      [10, 1, "outside"],
      [1, 10, "outside"],
      [1, 1, "inside"],
    ];
    assert.deepEqual(
      queries.map(([x, z]) => placement(x, z)),
      queries.map(([, , expected]) => expected),
      "the rectangular rim, interior and exterior",
    );
    const contains: (x: number, z: number) => boolean =
      AutoMovieEngineSpace.prepareFootprintContains({
        outer: ring,
        holes: [
          AutoMovieEngineSpace.footprintRing([
            point(0.5, 0.5),
            point(1.5, 0.5),
            point(1.5, 1.5),
            point(0.5, 1.5),
          ]),
        ],
      });
    assert.deepEqual(
      [contains(1, 1), contains(0.5 + 0.5e-9, 1), contains(0.25, 1)],
      [false, true, true],
      "the hole's interior and rim",
    );

    const long: (x: number, z: number) => AutoMovieRingPlacement =
      AutoMovieEngineSpace.prepareFootprintRingPlacement(
        AutoMovieEngineSpace.footprintRing([
          point(2 ** 55, 0),
          point(1, 0),
          point(1, 4),
          point(2 ** 55, 4),
        ]),
      );
    assert.deepEqual(long(0, 0), "boundary", "the rounded end of the long edge");

    for (const vertex of ring.plan) vertex.x += 10;
    assert.deepEqual(placement(11, 1), "inside", "the current planar ring");

    const tiny: (x: number, z: number) => AutoMovieRingPlacement =
      AutoMovieEngineSpace.prepareFootprintRingPlacement(
        AutoMovieEngineSpace.footprintRing([
          point(0, 0),
          point(4 * Number.MIN_VALUE, 0),
          point(0, 1),
        ]),
      );
    assert.throws(() => tiny(1, 0), (): boolean => true, "an unrepresentable scaled edge");

    const large: (x: number, z: number) => AutoMovieRingPlacement =
      AutoMovieEngineSpace.prepareFootprintRingPlacement(
        AutoMovieEngineSpace.footprintRing([
          point(-Number.MAX_VALUE / 2, 0),
          point(-Number.MAX_VALUE / 4, 0),
          point(-Number.MAX_VALUE / 4, 1),
        ]),
      );
    assert.throws(
      () =>
      large(Number.MAX_VALUE, 0),
      (): boolean => true,
      "an overflowing probe difference",
    );
  });

  test("ground height follows the top support across overlap", (): void => {
    /**
     * Every axis projection and sample height in these axis-aligned fixtures is
     * dyadic.
     */
    const GROUND_ROUNDING: number = 0;

    function rectangle(
      left: number,
      right: number,
      front: number,
      back: number,
      y: number,
    ): IAutoMovieSurface["polygon"] {
      return [
        { x: left, y, z: front },
        { x: right, y, z: front },
        { x: right, y, z: back },
        { x: left, y, z: back },
      ];
    }
    const space: IAutoMovieSpace = {
      id: "ramp",
      walkable: ["deck", "slope"],
      surfaces: [
        {
          id: "deck",
          kind: "floor",
          polygon: rectangle(-3, 1, -1, 1, 1),
          anchor: { x: -1, y: 1, z: 0 },
          rampTo: null,
        },
        {
          id: "slope",
          kind: "ramp",
          polygon: rectangle(0, 4, -1, 1, 1),
          anchor: { x: 0, y: 1, z: 0 },
          rampTo: { x: 4, y: 3, z: 0 },
        },
        {
          id: "blocked",
          kind: "floor",
          polygon: rectangle(1.5, 2.5, 0.25, 0.75, 9),
          anchor: { x: 2, y: 9, z: 0.5 },
          rampTo: null,
        },
      ],
    };
    const ground: ReturnType<typeof AutoMovieEngineSpace.spaceGround> =
      AutoMovieEngineSpace.spaceGround(space, -7);
    const answers: [number, number, number][] = [
      [-1, 0, 1],
      [0, 0, 1],
      [0.5, 0, 1.25],
      [2, 0, 2],
      [4, 0, 3],
      [4.0625, 0, -7],
      [2, 0.5, -7],
      [5, 0, -7],
    ];
    assert.equal(
      answers.every(([x, z, expected]): boolean =>
        nclose(ground(x, z), expected, GROUND_ROUNDING),
      ),
      true,
      "known support, overlap, ramp and fallback heights",
    );
  });
});

describe("AutoMovieEngineSpace relief height authority", (): void => {
  function v(x: number, z: number, y: number = 0): IAutoMovieVector3 {
    return { x, y, z };
  }

  /** Metres of rise per metre of +X, the one number both records are built on. */
  const RISE: number = 0.2;

  /**
   * Terrain that climbs along +X, stated as a sampled lattice.
   *
   * A lattice rather than a slope on purpose: a plane is the shape the scene's
   * two-anchor spelling can already say, so it could never show whether the
   * staged patch learned the world's rule. Bilinear interpolation reproduces a
   * function linear in X exactly, which is what lets a hand oracle read `RISE *
   * x` off both records.
   */
  function terrain(): IAutoMovieWorldSurface {
    return AutoMovieEngineWorld.heightfield({
      id: "slope",
      polygon: [
        { x: -8, z: -4 },
        { x: 12, z: -4 },
        { x: 12, z: 4 },
        { x: -8, z: 4 },
      ],
      origin: { x: -8, z: -4 },
      spacing: { x: 1, z: 1 },
      columns: 21,
      rows: 9,
      height: (point): number => point.x * RISE,
      walkable: true,
    });
  }

  /** The same ground as the patch a shot stages performers and feet on. */
  function reliefSurface(): IAutoMovieSurface {
    return {
      id: "slope",
      kind: "floor",
      polygon: terrain().polygon.map((point): IAutoMovieVector3 =>
        v(point.x, point.z),
      ),
      height: terrain().height,
    };
  }

  function reliefSpace(): IAutoMovieSpace {
    return {
      id: "slope-space",
      surfaces: [reliefSurface()],
      walkable: ["slope"],
    };
  }

  /** A rank of five abreast at `x` of -4, -2, 0, 2 and 4, standing on `ground`. */
  function rank(
    ground: readonly IAutoMovieWorldSurface[],
    anchorHeight: number,
  ): IAutoMovieFormationPlacement {
    return {
      id: "rank",
      count: 5,
      layout: {
        kind: "line",
        ranks: 1,
        files: 5,
        spacing: { lateral: 2, depth: 1 },
      },
      anchor: { x: 0, y: anchorHeight, z: 0 },
      facingDeg: 0,
      seed: 5,
      ground,
    };
  }

  /** A level patch and a ramp, spelled the way every space was spelled before. */
  function anchoredSpace(): IAutoMovieSpace {
    return {
      id: "yard",
      surfaces: [
        {
          id: "floor",
          kind: "floor",
          polygon: [v(-2, -2), v(2, -2), v(2, 2), v(-2, 2)],
          anchor: { x: 0, y: 0.75, z: 0 },
          rampTo: null,
        },
        {
          id: "ramp",
          kind: "ramp",
          polygon: [v(2, -1), v(6, -1), v(6, 1), v(2, 1)],
          anchor: { x: 2, y: 0, z: 0 },
          rampTo: { x: 6, y: 2, z: 0 },
        },
      ],
      walkable: ["floor", "ramp"],
    };
  }

  /** A level patch whose ramp anchor is simply absent, not written as `null`. */
  const sill: IAutoMovieSurface = {
    id: "sill",
    kind: "floor",
    polygon: [v(-1, -1), v(1, -1), v(1, 1)],
    anchor: v(0, 0, 3),
  };

  /** A patch that states no ground at all: what `validateSpace` refuses. */
  const stateless: IAutoMovieSurface = {
    id: "void",
    kind: "floor",
    polygon: [v(-1, -1), v(1, -1), v(1, 1)],
  };

  /**
   * Static formation placement and a staged surface read the same ground height.
   * Scenarios:
   *
   * - Sample lattice, cell interior, both edges and positions past the edge.
   * - Compare formed slots against the slope; retain anchored floors, ramps and
   *   fallbacks through staging.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads public terrain, formation and staged space APIs.
   * @evidence contracts/development/testing.md#independent-expectations The fixture's known slope times its clamped x coordinate supplies lattice and slot heights. Explicit planes supply the flat and ramp expectations, and the declared fallback covers an off-surface probe.
   * @evidence contracts/development/common.md#meaningful-documentation Checks terrain and formation height at lattice points, within cells, at clamped edges and past them. Exercises explicit flat and ramp definitions and fallback when staging has no applicable surface.
   */
  test("static formation placement and a staged surface read the same ground height", (): void => {
    const world = terrain(),
      patch = reliefSurface(),
      space = reliefSpace();
    const patchHeightAt = AutoMovieEngineSpace.prepareSurfaceHeightAt(patch);
    const worldHeightAt = AutoMovieEngineWorld.prepareSurfaceHeight(world);
    for (const [x, z] of [
      [0, 0],
      [3.5, 1.25],
      [11.75, -3.5],
      [-8, -4],
      [40, 40],
    ] as const) {
      const y = patchHeightAt(x, z);
      assert.deepEqual(worldHeightAt({ x, z }), y, "world and staged height agree exactly");
      assert.ok(nclose(y, RISE * Math.max(-8, Math.min(12, x)), 1e-12), "sampled plane clamps at edge");
    }
    const formation = rank([world], 0);
    for (let i = 0; i < formation.count; i++) {
      const point = AutoMovieEnginePopulationFormation.formationSlotPosition(
        formation,
        i,
      );
      assert.deepEqual(point.y, AutoMovieEngineSpace.prepareHeightAt(space)(point.x, point.z), "slot stands on staged ground");
      assert.ok(nclose(point.y, RISE * (i - 2) * 2, 1e-12), "slot samples its own slope position");
    }
    const flat = anchoredSpace(),
      [floor, ramp] = flat.surfaces;
    for (const [surface, x, z, y] of [
      [floor!, 1.5, -1.5, 0.75],
      [ramp!, 2, 0, 0],
      [ramp!, 4, 0.5, 1],
      [ramp!, 6, -0.5, 2],
      [sill, 9, -9, 3],
      [stateless, 3, 4, 0],
    ] as const)
      assert.deepEqual(AutoMovieEngineSpace.prepareSurfaceHeightAt(surface)(x, z), y, "anchored height");
    assert.deepEqual([
        AutoMovieEngineSpace.spaceGround(space)(50, 50),
        AutoMovieEngineSpace.spaceGround(space, 7)(50, 50),
      ], [0, 7], "outside all surfaces uses the declared fallback");
    const staged = AutoMovieEngineStage.stageScene(
      makeScriptWrite(),
      makeStagingWrite({ space: flat }),
    );
    assert.ok(staged.success && staged.value !== null &&
        JSON.stringify(staged.value.scene.space) === JSON.stringify(flat), "staging preserves the exact anchored space");
  });
});

describe("AutoMovieEngineSpace height queries", (): void => {
  function v(x: number, z: number, y: number = 0): IAutoMovieVector3 {
    return { x, y, z };
  }

  const floor: IAutoMovieSurface = {
    id: "floor",
    kind: "floor",
    polygon: [v(0, 0), v(10, 0), v(10, 10), v(0, 10)],
    anchor: { x: 0, y: 0, z: 0 },
    rampTo: null,
  };

  /** A table top an actor may not walk on (standable for objects only). */
  const deck: IAutoMovieSurface = {
    id: "deck",
    kind: "platform",
    polygon: [v(2, 2), v(4, 2), v(4, 4), v(2, 4)],
    holes: [[v(3.25, 3.25), v(3.75, 3.25), v(3.75, 3.75), v(3.25, 3.75)]],
    anchor: { x: 2, y: 1, z: 2 },
    rampTo: null,
  };

  /** A ramp rising 1 → 3 from x=6 to x=10, constant across z. */
  const ramp: IAutoMovieSurface = {
    id: "ramp",
    kind: "ramp",
    polygon: [v(6, 0), v(10, 0), v(10, 4), v(6, 4)],
    anchor: { x: 6, y: 1, z: 0 },
    rampTo: { x: 10, y: 3, z: 0 },
  };

  const tieA: IAutoMovieSurface = {
    id: "tieA",
    kind: "platform",
    polygon: [v(19, 19), v(21, 19), v(21, 21), v(19, 21)],
    anchor: { x: 19, y: 5, z: 19 },
    rampTo: null,
  };

  const tieB: IAutoMovieSurface = { ...tieA, id: "tieB" };

  const space: IAutoMovieSpace = {
    id: "set",
    surfaces: [floor, deck, ramp, tieA, tieB],
    walkable: ["floor", "ramp", "tieA", "tieB"],
  };

  /**
   * Prepared space queries select the highest containing surface.
   *
   * Scenarios:
   *
   * 1. The floor is flat and the ramp rises from 1 to 3 over four metres.
   * 2. Void has no surface or walking height. A no-go deck blocks the floor
   *    beneath its solid region and its hole rim. Inside the hole, the floor wins.
   * 3. Equal-height surfaces retain authored order.
   * 4. A ramp with zero XZ span reads its anchor height.
   * 5. A symmetric bowtie holds no point and fails space validation.
   * 6. A prepared containment reader keeps the original ring after rebinding.
   * 7. A short lattice contributes zero for missing samples and fails validation.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes height and walkability selection, a closed hole rim, ties, a degenerate ramp, and malformed footprint and lattice behavior.
   * @evidence contracts/development/testing.md#behavioral-verification Samples prepared height, surface and walkability readers over shared space geometry. Direct prepared surface readers cover degenerate height, crossing and rebound rings, and the short lattice. Space validation checks the malformed records with matching walkable IDs.
   * @evidence contracts/development/testing.md#independent-expectations The ramp rises 2 over 4 X units and has no Z slope. Deck height 1 exceeds floor 0, and the hole is open only within the square from 3.25 to 3.75. The bowtie's lobes cancel in signed area. The ten-metre ring contains (5,5) while the unit square excludes it, and the lattice stores 1 at the origin with no sample at the far corner.
   */
  test("prepared space queries select the highest containing surface", (): void => {
    const prepared: IAutoMoviePreparedSpace =
      AutoMovieEngineSpace.prepareSpace(space);
    const surfaceAt: ReturnType<typeof AutoMovieEngineSpace.prepareSurfaceAt> =
      AutoMovieEngineSpace.prepareSurfaceAt(space, prepared);
    const heightAt: ReturnType<typeof AutoMovieEngineSpace.prepareHeightAt> =
      AutoMovieEngineSpace.prepareHeightAt(space, prepared);
    const isWalkable: ReturnType<typeof AutoMovieEngineSpace.prepareIsWalkable> =
      AutoMovieEngineSpace.prepareIsWalkable(space, prepared);

    assert.ok(nclose(heightAt(1, 1) ?? NaN, 0), "flat patch height");
    assert.deepEqual(surfaceAt(1, 1)?.id, "floor", "flat patch surface");
    assert.deepEqual(isWalkable(1, 1), true, "walkable on floor");
    assert.ok(surfaceAt(8, 2)?.id === "ramp" &&
        isWalkable(8, 2) &&
        nclose(heightAt(8, 2) ?? NaN, 2) &&
        nclose(heightAt(7, 1) ?? NaN, 1.5), "the ramp wins above the floor and rises by half a metre per metre");
    assert.ok(nclose(heightAt(8, 0.5) ?? NaN, 2) && nclose(heightAt(8, 3.5) ?? NaN, 2), "ramp height is constant across z");
    assert.ok(surfaceAt(50, 50) === null &&
        heightAt(50, 50) === null &&
        !isWalkable(50, 50), "void supplies no surface or walking height");
    assert.ok(surfaceAt(3, 3)?.id === "deck" &&
        heightAt(3, 3) === null &&
        !isWalkable(3, 3) &&
        surfaceAt(3.25, 3.5)?.id === "deck" &&
        heightAt(3.25, 3.5) === null &&
        !isWalkable(3.25, 3.5), "the no-go deck blocks the floor at solid points and on the hole rim");
    assert.ok(surfaceAt(3.5, 3.5)?.id === "floor" &&
        nclose(heightAt(3.5, 3.5) ?? NaN, 0) &&
        isWalkable(3.5, 3.5), "the deck opening exposes the walkable floor");
    assert.deepEqual(surfaceAt(20, 20)?.id, "tieA", "tie keeps earlier");

    const degenerate: IAutoMovieSurface = {
      ...ramp,
      rampTo: { x: 6, y: 9, z: 0 },
    };
    const degenerateHeight: ReturnType<
      typeof AutoMovieEngineSpace.prepareSurfaceHeightAt
    > = AutoMovieEngineSpace.prepareSurfaceHeightAt(degenerate);
    assert.ok(nclose(degenerateHeight(8, 2), 1), "degenerate ramp axis reads flat");

    const bowtie: IAutoMovieSurface = {
      ...floor,
      polygon: [v(0, 0), v(10, 10), v(10, 0), v(0, 10)],
    };
    const bowtieContains: ReturnType<
      typeof AutoMovieEngineSpace.prepareSurfaceContains
    > = AutoMovieEngineSpace.prepareSurfaceContains(bowtie);
    assert.deepEqual(bowtieContains(5, 5), false, "the bowtie holds nothing");
    assert.ok(hasViolation(
        AutoMovieEngineProductionValidation.validateSpace({
          space: { id: space.id, surfaces: [bowtie], walkable: [bowtie.id] },
        }),
        "type",
        ".surfaces[0].polygon",
      ), "validation refuses the crossing ring");

    const snapshot: IAutoMovieSurface = { ...floor };
    const originalContains: ReturnType<
      typeof AutoMovieEngineSpace.prepareSurfaceContains
    > = AutoMovieEngineSpace.prepareSurfaceContains(snapshot);
    snapshot.polygon = [v(0, 0), v(1, 0), v(1, 1), v(0, 1)];
    const reboundContains: ReturnType<
      typeof AutoMovieEngineSpace.prepareSurfaceContains
    > = AutoMovieEngineSpace.prepareSurfaceContains(snapshot);
    assert.ok(originalContains(5, 5) && !reboundContains(5, 5), "the original and rebound rings retain distinct footprints");

    const short: IAutoMovieSurface = {
      id: "short",
      kind: "floor",
      polygon: floor.polygon,
      height: {
        kind: "heightfield",
        originX: 0,
        originZ: 0,
        spacingX: 5,
        spacingZ: 5,
        columns: 2,
        rows: 2,
        samples: [1],
      },
    };
    const shortHeight: ReturnType<
      typeof AutoMovieEngineSpace.prepareSurfaceHeightAt
    > = AutoMovieEngineSpace.prepareSurfaceHeightAt(short);
    assert.ok(nclose(shortHeight(0, 0), 1, 0) && nclose(shortHeight(10, 10), 0, 0), "missing samples contribute zero and the stored sample survives");
    assert.ok(hasViolation(
        AutoMovieEngineProductionValidation.validateSpace({
          space: { id: space.id, surfaces: [short], walkable: [short.id] },
        }),
        "range",
        ".height.samples",
      ), "validation refuses the short lattice");
  });
});

describe("AutoMovieEngineSpace.affordanceSupportContacts", (): void => {
  const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

  const UNIT: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };

  const SQUARE: IAutoMovieVector3[] = [
    { x: -0.5, y: 0, z: -0.5 },
    { x: 0.5, y: 0, z: -0.5 },
    { x: 0.5, y: 0, z: 0.5 },
    { x: -0.5, y: 0, z: 0.5 },
  ];

  /**
   * `affordanceSupportContacts` lifts a stack-top's extent corners through the
   * affordance frame and the parent world transform into the world-space contact
   * points the #601 support judgment consumes. The oracle is hand math on a
   * translated + yawed parent; mis-use (a point-like kind, a missing extent) is a
   * mis-wired pipeline and throws.
   *
   * Scenarios:
   *
   * 1. A unit-square top at local height 0.5 on a parent at (2, 0, 1) yawed 90°:
   *    each corner (x, 0, z) maps to world (2 + z, 0.5, 1 − x): all four hand
   *    oracles, `y` at the face height.
   * 2. Extent corner `y` is ignored (write 0): a corner authored with y = 7 lands at
   *    the same world point as y = 0.
   * 3. A `handle` (point-like) throws: support contacts only come from a stack-top.
   * 4. A stack-top with `extent: null` throws: nothing to rest on.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls affordanceSupportContacts and asserts one transformed point per extent corner, the expected world coordinates, ignored extent Y, and explicit misuse errors for a handle or missing extent.
   * @evidence contracts/development/testing.md#independent-expectations A positive 90-degree Y rotation sends (x,z) to (z,-x), so parent translation gives (2+z,0.5,1-x). These hand coordinates and error fragments are independent of the returned contacts; tolerance-based vectors permit ordinary quaternion rounding.
   * @evidence contracts/development/common.md#meaningful-documentation Checks four world-space contacts for a stack-top under translation and yaw, and exercises a nonzero input corner y, a point affordance and a missing extent.
   */
  test("affordanceSupportContacts lifts a stack-top's extent corners through the affordance frame and the parent world transform into the world-space contact points the #601 support judgment consumes", (): void => {
    const top: IAutoMovieAffordance = {
      id: "top",
      kind: "stack-top",
      frame: {
        translation: { x: 0, y: 0.5, z: 0 },
        rotation: IDENTITY,
        scale: UNIT,
      },
      extent: SQUARE,
    };
    const parentWorld: IAutoMovieTransform = {
      translation: { x: 2, y: 0, z: 1 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
        90,
      ),
      scale: UNIT,
    };

    const contacts: IAutoMovieVector3[] = AutoMovieEngineSpace.affordanceSupportContacts(
      {
        affordance: top,
        parentWorld,
      },
    );
    assert.deepEqual(contacts.length, 4, "one contact per extent corner");
    SQUARE.forEach((corner: IAutoMovieVector3, i: number): void => {
      assert.ok(vclose(contacts[i]!, { x: 2 + corner.z, y: 0.5, z: 1 - corner.x }), `corner ${i} lands at the yawed world point`);
    });

    const lofted: IAutoMovieVector3[] = AutoMovieEngineSpace.affordanceSupportContacts(
      {
        affordance: { ...top, extent: [{ x: 0.5, y: 7, z: 0.5 }, ...SQUARE] },
        parentWorld,
      },
    );
    assert.ok(vclose(lofted[0]!, { x: 2.5, y: 0.5, z: 0.5 }), "extent corner y is ignored");

    assert.ok(throwsError(
        (): IAutoMovieVector3[] =>
          AutoMovieEngineSpace.affordanceSupportContacts({
            affordance: { ...top, kind: "handle", extent: null },
            parentWorld,
          }),
        ['"handle", not a "stack-top"'],
      ), "a point-like kind throws");
    assert.ok(throwsError(
        (): IAutoMovieVector3[] =>
          AutoMovieEngineSpace.affordanceSupportContacts({
            affordance: { ...top, extent: null },
            parentWorld,
          }),
        ["has no extent"],
      ), "a stack-top without an extent throws");
  });
});
