import assert from "node:assert/strict";
import { nclose, throwsError, vclose } from "@automovie/config";
import type { IAutoMovieAnalysisSolid, IAutoMovieEnvironmentContext, IAutoMovieEnvironmentInstant, IAutoMovieHalfSpacePlane, IAutoMovieReferenceGround, IAutoMovieSolveSunPosition, IAutoMovieSunPosition, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { analysisContext } from "../internal/test/engine/analysisContext";
import { boxSolid } from "../internal/test/engine/boxSolid";
import { AutoMovieEngineAnalysis } from "./AutoMovieEngineAnalysis";
import { AutoMovieEngineEnvironment } from "./AutoMovieEngineEnvironment";

describe("AutoMovieEngineEnvironment", (): void => {
  test("orients sun positions in a ground-relative frame", (): void => {
    const site: Pick<IAutoMovieEnvironmentContext, "north" | "ground"> = {
      north: { x: 0, y: 0, z: -1 },
      ground: { up: { x: 0, y: 1, z: 0 }, elevation: 0 },
    };
    function toward(
      context: Pick<IAutoMovieEnvironmentContext, "north" | "ground">,
      azimuth: number,
      elevation: number,
    ): IAutoMovieVector3 {
      return AutoMovieEngineEnvironment.sunDirection({
        context,
        position: { zenith: 90 - elevation, azimuth, elevation },
      });
    }

    assert.equal(
      vclose(toward(site, 90, 0), { x: 1, y: 0, z: 0 }, 1e-12),
      true,
      "east on the horizon is +X",
    );
    assert.equal(
      vclose(toward(site, 0, 0), { x: 0, y: 0, z: -1 }, 1e-12),
      true,
      "north on the horizon is -Z",
    );
    assert.equal(
      vclose(toward(site, 180, 30), { x: 0, y: 0.5, z: Math.sqrt(3) / 2 }, 1e-12),
      true,
      "south at thirty degrees rises toward +Z",
    );

    assert.ok(vclose(toward(site, 0, 90), { x: 0, y: 1, z: 0 }, 1e-12));
    assert.ok(
      vclose(toward(site, 0, 45), { x: 0, y: Math.SQRT1_2, z: -Math.SQRT1_2 }, 1e-12),
    );
    const raised: Pick<IAutoMovieEnvironmentContext, "north" | "ground"> = {
      north: { x: 0, y: 5, z: -2 },
      ground: { up: { x: 0, y: 3, z: 0 }, elevation: 0 },
    };
    assert.equal(
      vclose(toward(raised, 135, 20), toward(site, 135, 20), 1e-12),
      true,
      "only north's ground-plane part and up's direction are read",
    );

    assert.deepEqual(
      [
        throwsError(
          (): IAutoMovieVector3 =>
            toward({ ...site, north: { x: 0, y: 2, z: 0 } }, 90, 0),
          "north",
        ),
        throwsError(
          (): IAutoMovieVector3 =>
            toward({ ...site, north: { x: 0, y: -3, z: 0 } }, 90, 0),
          "north",
        ),
      ],
      [true, true],
      "north parallel to up is refused",
    );

    const tilted: Pick<IAutoMovieEnvironmentContext, "north" | "ground"> = {
      north: { x: 1, y: 0.2, z: -1 },
      ground: { up: { x: 0.1, y: 1, z: 0.05 }, elevation: 0 },
    };
    const position: IAutoMovieSunPosition = { zenith: 60, azimuth: 135, elevation: 30 };
    const direction: IAutoMovieVector3 = AutoMovieEngineEnvironment.sunDirection({
      context: tilted,
      position,
    });
    const up: number = Math.hypot(0.1, 1, 0.05);
    const fromUp: number =
      (Math.acos(
        (direction.x * 0.1 + direction.y * 1 + direction.z * 0.05) / up,
      ) *
        180) /
      Math.PI;
    assert.equal(
      nclose(Math.hypot(direction.x, direction.y, direction.z), 1, 1e-12),
      true,
      "the direction is a unit vector",
    );
    assert.equal(
      nclose(fromUp, position.zenith, 1e-9),
      true,
      "its angle from up is the solved zenith",
    );
  });

  test("skyward holds for a direction with a positive component along the ground's up", (): void => {
    const ground: IAutoMovieReferenceGround = {
      up: { x: 0, y: 2, z: 0 },
      elevation: 5,
    };
    assert.equal(
      AutoMovieEngineEnvironment.skyward({ x: 1, y: 0.1, z: 0 }, ground),
      true,
      "above the horizon",
    );
    assert.equal(
      !AutoMovieEngineEnvironment.skyward({ x: 1, y: 0, z: 0 }, ground),
      true,
      "on the horizon",
    );
    assert.equal(
      !AutoMovieEngineEnvironment.skyward({ x: 0, y: -1, z: 0 }, ground),
      true,
      "below the horizon",
    );
  });
});

describe("AutoMovieEngineEnvironment context", (): void => {
  /**
   * Validate declared site observations and exercise instant lookup, convex-ray
   * clipping, ground directions and deterministic hemisphere sampling.
   *
   * Scenarios:
   *
   * 1. The declared site validates clean, lookup observes the noon label and absent
   *    dawn, and projected solids retain the neighbour id and six-plane count.
   * 2. The existing field-mutation table refuses zero directions, a blank instant
   *    label, duplicated instant ids, non-increasing time, negative illuminance
   *    and out-of-range humidity.
   * 3. A sun below the horizon with a beam is refused; the same sun with no beam is
   *    accepted, and so is a sun above the horizon with a beam.
   * 4. A context id, an instant id and an occluder id colliding with a
   *    building-owned id are each refused; the same context beside unrelated
   *    building ids is accepted.
   * 5. An occluder of fewer than four half-spaces, with a zero normal, or with a
   *    non-finite offset is refused, and the assertion form of the same rule
   *    throws on a duplicate id and a malformed plane.
   * 6. The slab test answers hand geometry: inside, ahead, behind, parallel outside,
   *    parallel inside, beyond the ray's own length, and exactly tangent at the
   *    origin; a nearly parallel ray is judged by its slope against the unit
   *    normal, so scaling a plane's normal does not change the verdict.
   * 7. Hemisphere directions have the requested population, unit length and positive
   *    normal projection for both signs of normal z, an oblique normal and a
   *    singleton; fractional/zero counts and zero normals are refused.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs the actual context validator, instant/solid projection, slab/union/horizon predicates and hemisphere sampler through ordered parts. Literal statuses, fields, ray verdicts, lengths/norms/projections, replay and located throws expose lost records, wrong horizon signs or scale-sensitive parallel clipping. Each nonfinite instant field must produce only its own range finding. At equal positive coordinate ratios, a normal with two maximum finite components yields the unit-scale ray's samples.
   * @evidence contracts/development/testing.md#independent-expectations Local unit-box inequalities determine ray entry/exit, exact face touch and the 0.5-versus-1 distance boundary; positive normal rescaling preserves one half-space. Sample directions must number count, have unit norm at original 1e-9 tolerance and positive normal dot product. Repeated JSON direction text checks only same-process deterministic serialization, not cross-platform execution or cosine-distribution accuracy; projection assertions observe id/count rather than reference ownership or complete field identity.
   * @evidence contracts/development/common.md#meaningful-documentation Validates site instants, building-owned IDs and occluder planes. Exercises tangent, parallel and range-limited rays, scale-invariant plane clipping, hemisphere directions and malformed direction or sample inputs.
   */
  test("validate declared site observations and exercise instant lookup, convex-ray clipping, ground directions and deterministic hemisphere sampling", (): void => {
    const context: IAutoMovieEnvironmentContext = analysisContext();
    assert.deepEqual(AutoMovieEngineEnvironment.validateContext({ context }), { success: true, value: null }, "the declared site validates clean");
    assert.deepEqual([
        AutoMovieEngineEnvironment.instant(context, "noon")?.label,
        AutoMovieEngineEnvironment.instant(context, "dawn"),
      ], ["equinox-1200", null], "an instant is found by id and absent ids read as null");
    const neighbour: { id: string; planes: IAutoMovieHalfSpacePlane[] } =
      boxSolid("neighbour", { x: 2, y: 0, z: -2 }, { x: 4, y: 10, z: 2 });
    const occluded: IAutoMovieEnvironmentContext = analysisContext({
      occluders: [{ ...neighbour, kind: "neighbour-tower" }],
    });
    assert.ok(((): boolean => {
        const observed: (string | number)[][] =
          AutoMovieEngineEnvironment.contextSolids(occluded).map(
            (solid: IAutoMovieAnalysisSolid): (string | number)[] => [
              solid.id,
              solid.planes.length,
            ],
          );
        return (
          Array.isArray(observed) &&
          observed.length === 1 &&
          Array.isArray(observed[0]!) &&
          observed[0]!.length === 2 &&
          observed[0]![0] === "neighbour" &&
          typeof observed[0]![1]! === "number" &&
          nclose(observed[0]![1]!, 6)
        );
      })(), "context occluders convert to analysis solids without gaining ownership");
    function broken(
      overrides: Partial<IAutoMovieEnvironmentContext>,
    ): ReturnType<typeof AutoMovieEngineEnvironment.validateContext> {
      return AutoMovieEngineEnvironment.validateContext({
        context: analysisContext(overrides),
      });
    }
    function instantOf(
      index: number,
      patch: Partial<IAutoMovieEnvironmentContext["instants"][number]>,
    ): IAutoMovieEnvironmentContext["instants"] {
      const instants: IAutoMovieEnvironmentInstant[] = analysisContext().instants;
      instants[index] = { ...instants[index]!, ...patch };
      return instants;
    }
    assert.deepEqual(namedFacts([
        [
          "zero north",
          (): boolean =>
            hasViolation(
              broken({ north: { x: 0, y: 0, z: 0 } }),
              "range",
              "north",
            ),
        ],
        [
          "zero ground up",
          (): boolean =>
            hasViolation(
              broken({ ground: { up: { x: 0, y: 0, z: 0 }, elevation: 0 } }),
              "range",
              "ground.up",
            ),
        ],
        [
          "blank instant label",
          (): boolean =>
            hasViolation(
              broken({ instants: instantOf(0, { label: "" }) }),
              "type",
              "instants[0].label",
            ),
        ],
        [
          "duplicate instant id",
          (): boolean =>
            hasViolation(
              broken({ instants: instantOf(1, { id: "noon" }) }),
              "type",
              "instants[1].id",
            ),
        ],
        [
          "non-increasing instant time",
          (): boolean =>
            hasViolation(
              broken({ instants: instantOf(1, { time: -10 }) }),
              "range",
              "instants[1].time",
            ),
        ],
        [
          "zero sun",
          (): boolean =>
            hasViolation(
              broken({ instants: instantOf(0, { sun: { x: 0, y: 0, z: 0 } }) }),
              "range",
              "instants[0].sun",
            ),
        ],
        [
          "negative beam",
          (): boolean =>
            hasViolation(
              broken({
                instants: instantOf(0, { directNormalIlluminance: -1 }),
              }),
              "range",
              "instants[0].directNormalIlluminance",
            ),
        ],
        [
          "negative sky",
          (): boolean =>
            hasViolation(
              broken({
                instants: instantOf(0, { diffuseHorizontalIlluminance: -5 }),
              }),
              "range",
              "instants[0].diffuseHorizontalIlluminance",
            ),
        ],
        [
          "out of range humidity",
          (): boolean =>
            hasViolation(
              broken({
                instants: instantOf(0, { outdoorRelativeHumidity: 1.5 }),
              }),
              "range",
              "instants[0].outdoorRelativeHumidity",
            ),
        ],
      ]), {
        "zero north": true,
        "zero ground up": true,
        "blank instant label": true,
        "duplicate instant id": true,
        "non-increasing instant time": true,
        "zero sun": true,
        "negative beam": true,
        "negative sky": true,
        "out of range humidity": true,
      }, "every declared field of the context has a refusing twin");
    assert.deepEqual({
        beamBelow: hasViolation(
          broken({
            instants: instantOf(2, { directNormalIlluminance: 700 }),
          }),
          "range",
          "instants[2].directNormalIlluminance",
        ),
        // The night instant already declares a sun below the horizon and no beam;
        // it is the negative twin of the case above and must stay clean.
        darkBelow: AutoMovieEngineEnvironment.validateContext({ context })
          .success,
        // A zero ground direction must report itself rather than produce a second
        // complaint about the beam that reads it.
        unusableGround: hasViolation(
          broken({
            ground: { up: { x: 0, y: 0, z: 0 }, elevation: 0 },
            instants: instantOf(2, { directNormalIlluminance: 700 }),
          }),
          "range",
          "instants[2].directNormalIlluminance",
        ),
      }, { beamBelow: true, darkBelow: true, unusableGround: false }, "a sun under the horizon may not declare a beam, and the same sun without one may");
    assert.deepEqual({
        site: hasViolation(
          AutoMovieEngineEnvironment.validateContext({
            context,
            reserved: ["site"],
          }),
          "type",
          "$input.id",
        ),
        instant: hasViolation(
          AutoMovieEngineEnvironment.validateContext({
            context,
            reserved: ["noon"],
          }),
          "type",
          "instants[0].id",
        ),
        occluder: hasViolation(
          AutoMovieEngineEnvironment.validateContext({
            context: occluded,
            reserved: ["neighbour"],
          }),
          "type",
          "occluders[0].id",
        ),
        unrelated: AutoMovieEngineEnvironment.validateContext({
          context: occluded,
          reserved: ["tower/hall-wall", "space:tower/hall"],
        }).success,
      }, { site: true, instant: true, occluder: true, unrelated: true }, "no context id may collide with a building-owned id");
    assert.deepEqual(namedFacts([
        [
          "blank occluder kind",
          (): boolean =>
            hasViolation(
              broken({
                occluders: [{ id: "a", kind: "", planes: neighbour.planes }],
              }),
              "type",
              "occluders[0].kind",
            ),
        ],
        [
          "duplicate occluder id",
          (): boolean =>
            hasViolation(
              broken({
                occluders: [
                  { id: "a", kind: "mass", planes: neighbour.planes },
                  { id: "a", kind: "mass", planes: neighbour.planes },
                ],
              }),
              "type",
              "occluders[1].id",
            ),
        ],
        [
          "three half-spaces",
          (): boolean =>
            hasViolation(
              broken({
                occluders: [
                  {
                    id: "a",
                    kind: "mass",
                    planes: neighbour.planes.slice(0, 3),
                  },
                ],
              }),
              "range",
              "occluders[0].planes",
            ),
        ],
        [
          "zero plane normal",
          (): boolean =>
            hasViolation(
              broken({
                occluders: [
                  {
                    id: "a",
                    kind: "mass",
                    planes: [
                      { normal: { x: 0, y: 0, z: 0 }, offset: 1 },
                      ...neighbour.planes.slice(1),
                    ],
                  },
                ],
              }),
              "range",
              "occluders[0].planes[0]",
            ),
        ],
        [
          "assertion accepts the declared mass",
          (): true => {
            AutoMovieEngineAnalysis.assertAnalysisSolids(
              [neighbour],
              "shading solid",
            );
            return true;
          },
        ],
        [
          "assertion refuses a duplicate id",
          (): boolean =>
            throwsError(
              (): void =>
                AutoMovieEngineAnalysis.assertAnalysisSolids(
                  [neighbour, neighbour],
                  "shading solid",
                ),
              "declared twice",
            ),
        ],
        [
          "assertion refuses a malformed plane",
          (): boolean =>
            throwsError(
              (): void =>
                AutoMovieEngineAnalysis.assertAnalysisSolids(
                  [
                    {
                      id: "flat",
                      planes: [{ normal: { x: 0, y: 0, z: 0 }, offset: 0 }],
                    },
                  ],
                  "shading solid",
                ),
              "is malformed at",
            ),
        ],
      ]), {
        "blank occluder kind": true,
        "duplicate occluder id": true,
        "three half-spaces": true,
        "zero plane normal": true,
        "assertion accepts the declared mass": true,
        "assertion refuses a duplicate id": true,
        "assertion refuses a malformed plane": true,
      }, "an occluder that bounds nothing is refused, and the assertion form throws");
    // A unit cube from (0,0,0) to (1,1,1), read from points whose relationship to
    // it is decided by hand rather than by running the routine.
    const cube: { id: string; planes: IAutoMovieHalfSpacePlane[] } = boxSolid(
      "cube",
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 1, z: 1 },
    );
    function shoot(
      origin: IAutoMovieVector3,
      direction: IAutoMovieVector3,
      maxDistance: number = Infinity,
    ): boolean {
      return AutoMovieEngineEnvironment.solidBlocks({
        origin,
        direction,
        planes: cube.planes,
        maxDistance,
      });
    }
    assert.deepEqual({
        inside: shoot({ x: 0.5, y: 0.5, z: 0.5 }, { x: 1, y: 0, z: 0 }),
        ahead: shoot({ x: -1, y: 0.5, z: 0.5 }, { x: 1, y: 0, z: 0 }),
        behind: shoot({ x: -1, y: 0.5, z: 0.5 }, { x: -1, y: 0, z: 0 }),
        parallelOutside: shoot({ x: 0.5, y: 2, z: 0.5 }, { x: 1, y: 0, z: 0 }),
        parallelInside: shoot({ x: -1, y: 0.5, z: 0.5 }, { x: 1, y: 0, z: 0 }),
        // The near face sits at t = 1 and the ray is only half that long.
        tooShort: shoot({ x: -1, y: 0.5, z: 0.5 }, { x: 1, y: 0, z: 0 }, 0.5),
        // Exactly long enough to touch the near face.
        justLongEnough: shoot({ x: -1, y: 0.5, z: 0.5 }, { x: 1, y: 0, z: 0 }, 1),
        // Leaves the box exactly at the origin: an exit parameter of zero is not
        // an obstruction.
        tangentAtOrigin: shoot({ x: 1, y: 0.5, z: 0.5 }, { x: 1, y: 0, z: 0 }),
        diagonalMiss: shoot({ x: -1, y: -1, z: 0.5 }, { x: 0, y: 1, z: 0 }),
      }, {
        inside: true,
        ahead: true,
        behind: false,
        parallelOutside: false,
        parallelInside: true,
        tooShort: false,
        justLongEnough: true,
        tangentAtOrigin: false,
        diagonalMiss: false,
      }, "the slab test answers hand geometry on every side of the interval");
    // A slab from z = 1e-12 m upward, bounded to a 20 m box, whose floor plane is
    // written once with a unit normal and once with the same normal scaled to
    // 1e-6. A ray from the origin rising at a slope of 1e-9 crosses that floor
    // 1 mm away, so both spellings of the same solid must block it.
    const rising: IAutoMovieVector3 = { x: 1, y: 0, z: 1e-9 };
    {
        function slab(scale: number): boolean {
          return AutoMovieEngineEnvironment.solidBlocks({
            origin: { x: 0, y: 0, z: 0 },
            direction: rising,
            planes: [
              { normal: { x: 0, y: 0, z: -scale }, offset: -scale * 1e-12 },
              { normal: { x: 0, y: 0, z: 1 }, offset: 10 },
              { normal: { x: 1, y: 0, z: 0 }, offset: 10 },
              { normal: { x: -1, y: 0, z: 0 }, offset: 10 },
              { normal: { x: 0, y: 1, z: 0 }, offset: 10 },
              { normal: { x: 0, y: -1, z: 0 }, offset: 10 },
            ],
            maxDistance: Infinity,
          });
        }
        assert.deepEqual({ unit: slab(1), short: slab(1e-6) }, { unit: true, short: true }, "the parallel test reads the slope against the unit normal, not the authored length");
        assert.deepEqual({
            none: AutoMovieEngineEnvironment.rayObstructed({
              origin: { x: -1, y: 0.5, z: 0.5 },
              direction: { x: -1, y: 0, z: 0 },
              solids: [cube, neighbour],
              maxDistance: Infinity,
            }),
            one: AutoMovieEngineEnvironment.rayObstructed({
              origin: { x: -1, y: 0.5, z: 0.5 },
              direction: { x: 1, y: 0, z: 0 },
              solids: [cube, neighbour],
              maxDistance: Infinity,
            }),
            empty: AutoMovieEngineEnvironment.rayObstructed({
              origin: { x: 0, y: 0, z: 0 },
              direction: { x: 0, y: 1, z: 0 },
              solids: [],
              maxDistance: Infinity,
            }),
          }, { none: false, one: true, empty: false }, "a ray is obstructed when any one solid stops it");
        assert.deepEqual({
            up: AutoMovieEngineEnvironment.skyward(
              { x: 0, y: 1, z: 0 },
              context.ground,
            ),
            down: AutoMovieEngineEnvironment.skyward(
              { x: 0, y: -1, z: 0 },
              context.ground,
            ),
            grazing: AutoMovieEngineEnvironment.skyward(
              { x: 1, y: 0, z: 0 },
              context.ground,
            ),
          }, { up: true, down: false, grazing: false }, "the reference ground decides which directions are sky");
        function sampled(normal: IAutoMovieVector3, count: number): boolean {
          const directions: IAutoMovieVector3[] =
            AutoMovieEngineEnvironment.hemisphereDirections({
              normal,
              count,
            });
          return (
            directions.length === count &&
            directions.every(
              (direction: IAutoMovieVector3): boolean =>
                nclose(Math.hypot(direction.x, direction.y, direction.z), 1, 1e-9) &&
                direction.x * normal.x +
                  direction.y * normal.y +
                  direction.z * normal.z >
                  0,
            )
          );
        }
        assert.deepEqual(AutoMovieEngineEnvironment.hemisphereDirections({
            normal: { x: Number.MAX_VALUE, y: Number.MAX_VALUE, z: 0 },
            count: 8,
          }), AutoMovieEngineEnvironment.hemisphereDirections({
            normal: { x: 1, y: 1, z: 0 },
            count: 8,
          }), "large finite components retain the direction of their unit-scale ray");
        assert.deepEqual(namedFacts([
            ["positive z normal", (): boolean => sampled({ x: 0, y: 0, z: 1 }, 64)],
            ["negative z normal", (): boolean => sampled({ x: 0, y: 0, z: -1 }, 64)],
            ["oblique normal", (): boolean => sampled({ x: 1, y: 2, z: -2 }, 32)],
            ["single direction", (): boolean => sampled({ x: 0, y: 1, z: 0 }, 1)],
            [
              "deterministic",
              (): boolean => {
                const first: IAutoMovieVector3[] =
                  AutoMovieEngineEnvironment.hemisphereDirections({
                    normal: { x: 0, y: 1, z: 0 },
                    count: 8,
                  });
                const second: IAutoMovieVector3[] =
                  AutoMovieEngineEnvironment.hemisphereDirections({
                    normal: { x: 0, y: 1, z: 0 },
                    count: 8,
                  });
                return JSON.stringify(first) === JSON.stringify(second);
              },
            ],
            [
              "fractional count",
              (): boolean =>
                throwsError(
                  (): IAutoMovieVector3[] =>
                    AutoMovieEngineEnvironment.hemisphereDirections({
                      normal: { x: 0, y: 1, z: 0 },
                      count: 1.5,
                    }),
                  "positive safe integer",
                ),
            ],
            [
              "zero count",
              (): boolean =>
                throwsError(
                  (): IAutoMovieVector3[] =>
                    AutoMovieEngineEnvironment.hemisphereDirections({
                      normal: { x: 0, y: 1, z: 0 },
                      count: 0,
                    }),
                  "positive safe integer",
                ),
            ],
            [
              "zero normal",
              (): boolean =>
                throwsError(
                  (): IAutoMovieVector3[] =>
                    AutoMovieEngineEnvironment.hemisphereDirections({
                      normal: { x: 0, y: 0, z: 0 },
                      count: 4,
                    }),
                  "non-zero normal",
                ),
            ],
          ]), {
            "positive z normal": true,
            "negative z normal": true,
            "oblique normal": true,
            "single direction": true,
            deterministic: true,
            "fractional count": true,
            "zero count": true,
            "zero normal": true,
          }, "cosine-weighted directions stay unit length inside their own hemisphere");
    }
  });
});

describe("AutoMovieEngineEnvironment.validateContext direction norms", (): void => {
  /**
   * A direction with finite components cannot bypass the horizon rule through an overflowing norm.
   *
   * Scenarios:
   * 1. Overflowing site north, ground up and sun directions are refused at their vector paths.
   * 2. Large directions with representable norms keep above-horizon acceptance and below-horizon beam refusal.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Exercises the real environment validator and requires located range violations for overflowing norms, catching the former silent usable-direction skip.
   * @evidence contracts/development/testing.md#independent-expectations Two Number.MAX_VALUE components have an unrepresentable Euclidean norm; vertical finite rescaling preserves the sign of solar elevation. Expected paths follow the public validator contract.
   * @evidence contracts/development/common.md#meaningful-documentation Checks overflow at site north, ground up and instant sun paths. Compares large representable directions above and below the horizon while the beam remains positive.
   */
  test("A direction with finite components cannot bypass the horizon rule through an overflowing norm", (): void => {
    for (const field of ["north", "ground", "sun"] as const) {
      const context: IAutoMovieEnvironmentContext = analysisContext();
      const direction: IAutoMovieVector3 = {
        x: Number.MAX_VALUE,
        y: -Number.MAX_VALUE,
        z: 0,
      };
      if (field === "north") context.north = direction;
      else if (field === "ground") context.ground.up = direction;
      else context.instants[0]!.sun = direction;
      const location: string =
        field === "north"
          ? "$input.north"
          : field === "ground"
            ? "$input.ground.up"
            : "$input.instants[0].sun";
      assert.ok(hasViolation(
          AutoMovieEngineEnvironment.validateContext({ context }),
          "range",
          location,
        ), `overflowing ${field} is refused`);
    }
    const finite: IAutoMovieEnvironmentContext = analysisContext();
    finite.ground.up = { x: 0, y: 1e300, z: 0 };
    finite.instants[0]!.sun = { x: 0, y: 1e300, z: 0 };
    assert.ok(AutoMovieEngineEnvironment.validateContext({ context: finite }).success, "large finite norms remain valid");
    finite.instants[0]!.sun.y = -1e300;
    assert.ok(hasViolation(
        AutoMovieEngineEnvironment.validateContext({ context: finite }),
        "range",
        "$input.instants[0].directNormalIlluminance",
      ), "finite negative elevation still forbids a beam");
  });
});

describe("AutoMovieEngineEnvironment.solveSunPosition", (): void => {
  /** Build a UTC calendar instant. */
  function utc(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    second: number,
  ): IAutoMovieSolveSunPosition.IUtc {
    return {
      year,
      month,
      day,
      hour,
      minute,
      second,
    };
  }

  /**
   * Solve the sun's topocentric position against the published example of the
   * solar position report and against the geometry of an equinox at the equator.
   *
   * Scenarios:
   *
   * 1. The Reda and Andreas 2004 example site (39.742476 N, 105.1786 W, 1830.14 m,
   *    820 mbar, 11 C, 2003-10-17 19:30:30 UTC) gives zenith 50.11162 and azimuth
   *    194.34024 within 0.02 degrees, and elevation is 90 minus zenith.
   * 2. At 0 N 0 E on 2025-03-20 12:00 UTC the zenith is below 3 degrees: the
   *    declination is near zero at the equinox and the equation of time leaves
   *    the hour angle near -1.9 degrees.
   * 3. At the same site at 18:47 UTC the sun is about 10 degrees below the horizon:
   *    its elevation is negative and halving the pressure leaves it unchanged, so
   *    no refraction was applied; at 17:40 UTC, 7 degrees up, the same pressure
   *    change lowers the elevation, so refraction applies above the horizon.
   * 4. Out-of-domain inputs throw naming the field: latitude 91, month 13, 29
   *    February of 2025, pressure 0 and temperature -300; 29 February of 2024, a
   *    leap year, is accepted.
   * 5. Nonfinite site and atmosphere values and fractional integer UTC fields throw
   *    naming the field. A fractional second, second 60 and equivalent longitudes
   *    apart by one turn are admitted.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the exported solver on calendar instants and asserts its zenith, azimuth and elevation, the refraction gate through pressure sensitivity, and its refusals; a wrong Julian Day, sidereal time, azimuth convention or refraction gate moves these angles by far more than the tolerance.
   * @evidence contracts/development/testing.md#independent-expectations The first case's values are the published example of Reda and Andreas 2004 (NREL/TP-560-34302, table A5.1); the 0.02-degree tolerance is the issue's bound on the low-accuracy method. The equinox case follows from declination near zero and an equation of time near -7.5 minutes. Refraction proportional to pressure is the cited equation 42's form, not the implementation's output.
   * @evidence contracts/development/common.md#meaningful-documentation Compares the solver to the published Reda and Andreas site and an equatorial equinox. Exercises pressure-sensitive refraction, finite site inputs, integral civil fields, fractional seconds and the inclusive leap-second bound.
   */
  test("solve the sun's topocentric position against the published example of the solar position report and against the geometry of an equinox at the equator", (): void => {
    const example: IAutoMovieSunPosition =
      AutoMovieEngineEnvironment.solveSunPosition({
        latitude: 39.742476,
        longitude: -105.1786,
        elevation: 1830.14,
        pressure: 820,
        temperature: 11,
        utc: utc(2003, 10, 17, 19, 30, 30),
      });
    assert.ok(nclose(example.zenith, 50.11162, 0.02), "published example zenith");
    assert.ok(nclose(example.azimuth, 194.34024, 0.02), "published example azimuth");
    assert.ok(nclose(example.elevation, 90 - example.zenith, 1e-12), "elevation is 90 minus zenith");

    const equinox: IAutoMovieSunPosition =
      AutoMovieEngineEnvironment.solveSunPosition({
        latitude: 0,
        longitude: 0,
        utc: utc(2025, 3, 20, 12, 0, 0),
      });
    assert.ok(equinox.zenith >= 0 && equinox.zenith < 3, "equinox noon at the equator is near the zenith");

    function below(pressure: number): number {
      return AutoMovieEngineEnvironment.solveSunPosition({
        latitude: 0,
        longitude: 0,
        pressure,
        utc: utc(2025, 3, 20, 18, 47, 0),
      }).elevation;
    }
    assert.ok(below(1013.25) < -9.5 && below(1013.25) > -10.5, "a sun ten degrees down reports a negative elevation");
    assert.deepEqual(below(1013.25), below(500), "below the floor no refraction reads the pressure");
    function above(pressure: number): number {
      return AutoMovieEngineEnvironment.solveSunPosition({
        latitude: 0,
        longitude: 0,
        pressure,
        utc: utc(2025, 3, 20, 17, 40, 0),
      }).elevation;
    }
    assert.ok(above(1013.25) > 0 && above(1013.25) - above(500) > 0.01, "above the horizon refraction lifts the sun in proportion to pressure");

    function refuses(
      patch: Partial<IAutoMovieSolveSunPosition.IProps>,
      field: string,
    ): boolean {
      return throwsError(
        (): IAutoMovieSunPosition =>
          AutoMovieEngineEnvironment.solveSunPosition({
            latitude: 0,
            longitude: 0,
            utc: utc(2025, 3, 20, 12, 0, 0),
            ...patch,
          }),
        field,
      );
    }
    assert.deepEqual({
        latitude: refuses({ latitude: 91 }, "latitude"),
        month: refuses({ utc: utc(2025, 13, 1, 0, 0, 0) }, "utc.month"),
        day: refuses({ utc: utc(2025, 2, 29, 0, 0, 0) }, "utc.day"),
        pressure: refuses({ pressure: 0 }, "pressure"),
        temperature: refuses({ temperature: -300 }, "temperature"),
        leap: refuses({ utc: utc(2024, 2, 29, 0, 0, 0) }, "utc"),
      }, {
        latitude: true,
        month: true,
        day: true,
        pressure: true,
        temperature: true,
        leap: false,
      }, "out-of-domain fields are refused by name");
    for (const [field, value] of [
      ["year", 2025.5],
      ["year", Infinity],
      ["month", 3.5],
      ["day", 20.5],
      ["hour", 12.5],
      ["minute", 30.5],
      ["second", Infinity],
    ] as const)
      assert.ok(refuses(
          { utc: { ...utc(2025, 3, 20, 12, 0, 0), [field]: value } },
          `utc.${field}`,
        ), `invalid UTC ${field} is refused for ${value}`);
    function at(
      longitude: number,
      minute: number,
      second: number,
    ): IAutoMovieSunPosition {
      return AutoMovieEngineEnvironment.solveSunPosition({
        latitude: 0,
        longitude,
        utc: utc(2025, 3, 20, 12, minute, second),
      });
    }
    assert.ok(nclose(at(375, 30, 30.25).elevation, at(15, 30, 30.25).elevation, 1e-9), "an additional full longitude turn preserves the elevation");
    assert.ok(nclose(at(15, 30, 60).elevation, at(15, 31, 0).elevation, 1e-9), "second sixty maps to the following minute in the Julian-day formula");
  });
});
