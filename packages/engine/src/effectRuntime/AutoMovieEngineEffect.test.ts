import assert from "node:assert/strict";
import { nclose, throwsError } from "@automovie/config";
import { IAutoMovieCompiledEffect, type IAutoMovieCompiledShotSource, type IAutoMovieContactReceipt, type IAutoMovieEffectRecipe, type IAutoMovieEffectSample, type IAutoMovieGeometryQuery, type IAutoMovieProductionDesign, type IAutoMovieQuaternion, type IAutoMovieSceneNode, IAutoMovieShotContract, IAutoMovieShotEffectCue, type IAutoMovieVector3, IAutoMovieWorldDesign, IAutoMovieWorldEffectZone } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEngineGeometryObservation } from "../geometry/AutoMovieEngineGeometryObservation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { createModel } from "../internal/test/engine/createModel";
import { filmEffectRecipe } from "../internal/test/engine/filmEffectRecipe";
import { filmEffectWorld } from "../internal/test/engine/filmEffectWorld";
import { filmEffectZone } from "../internal/test/engine/filmEffectZone";
import { nodeCanonicalDigest } from "../internal/test/engine/nodeCanonicalDigest";
import { PhysicalTolerance } from "../internal/test/engine/PhysicalTolerance";
import { shotContractFixture } from "../internal/test/engine/shotContractFixture";
import { AutoMovieEnginePhysics } from "../physics/AutoMovieEnginePhysics";
import { AutoMovieEngineEffect } from "./AutoMovieEngineEffect";

describe("AutoMovieEngineEffect compiled streams", (): void => {
  /**
   * Effect streams preserve their owner protocol, ordered cue identity and
   * independent input data.
   *
   * Scenarios:
   *
   * 1. Materialize sorted cues, skip unresolved zones/recipes and preserve optional
   *    events.
   * 2. Check shot/film domain-separated seeds, canonical digests and requested
   *    clocks.
   * 3. Mutate emitted bounds, recipe and intensity without changing authored inputs.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify sorted declared cues, missing binding cases, shot and film identity, and independent output data.
   * @evidence contracts/development/testing.md#behavioral-verification The test materializes effects under both ownership protocols and observes order, seeds, digests, event references and clocks. It mutates the returned bounds, recipe and intensity, then checks the original input.
   * @evidence contracts/development/testing.md#independent-expectations The authored cue IDs and protocol inputs establish the expected order, selected resources and independent digest. Distinct shot and film domains require their distinct seeds. A returned copy must preserve the original authored records after mutation.
   */
  test("effect streams preserve their owner protocol, ordered cue identity and independent input data", (): void => {
    const contract: IAutoMovieShotContract = shotContractFixture("shot-1");
    const world: IAutoMovieWorldDesign = {
      ...filmEffectWorld(),
      effectZones: [
        filmEffectZone("yard"),
        filmEffectZone("gate", "fog-recipe", 5),
        filmEffectZone("ruin", "missing-recipe", 9),
      ],
    };
    const cues: IAutoMovieShotEffectCue[] = [
      { id: "b", zone: "gate", start: 1, end: 2, intensity: { from: 0, to: 1 } },
      {
        id: "a",
        zone: "yard",
        start: 0,
        end: 1,
        intensity: { from: 1, to: 0.5 },
        event: "door-opens",
      },
      {
        id: "lost",
        zone: "moat",
        start: 0,
        end: 1,
        intensity: { from: 1, to: 1 },
      },
      {
        id: "orphan",
        zone: "ruin",
        start: 0,
        end: 1,
        intensity: { from: 1, to: 1 },
      },
    ];

    const shot: IAutoMovieCompiledEffect[] =
      AutoMovieEngineEffect.materializeCompiledEffects({
        type: "shot",
        world,
        contract,
        fixedStepSeconds: 1 / 30,
        cues,
      });
    assert.deepEqual(shot.map(
        (
          stream: IAutoMovieCompiledEffect,
        ): {
          id: string;
          zone: string;
          kind: IAutoMovieCompiledEffect["kind"];
          event: string | null;
          window: number[];
          step: number;
        } => ({
          id: stream.id,
          zone: stream.zone,
          kind: stream.kind,
          event: stream.event ?? null,
          window: [stream.start, stream.end],
          step: stream.fixedStepDuration,
        }),
      ), [
        {
          id: "a",
          zone: "yard",
          kind: "fog",
          event: "door-opens",
          window: [0, 1],
          step: 1 / 30,
        },
        {
          id: "b",
          zone: "gate",
          kind: "fog",
          event: null,
          window: [1, 2],
          step: 1 / 30,
        },
      ], "shot streams are ordered, filtered, and carry their event");
    function zoneSeed(id: string): number {
      return world.effectZones.find(
        (zone: IAutoMovieWorldEffectZone): boolean => zone.id === id,
      )!.seed;
    }
    assert.deepEqual(shot.map((stream: IAutoMovieCompiledEffect): (string | number)[] => [
        stream.seed,
        stream.digest,
      ]), shot.map((stream: IAutoMovieCompiledEffect): (string | number)[] => [
        Number.parseInt(
          nodeCanonicalDigest({
            protocol: "automovie.effect-stream.v1",
            shot: "shot-1",
            cue: stream.id,
            recipeSeed: 7,
            zoneSeed: zoneSeed(stream.zone),
          }).slice(7, 20),
          16,
        ),
        nodeCanonicalDigest({ ...stream, digest: undefined }),
      ]), "shot seeds and digests follow the shot stream protocol");
    shot[0]!.bounds.min.x = 99;
    shot[0]!.recipe.seed = 99;
    shot[0]!.intensity.from = 99;
    assert.deepEqual([
        world.effectZones[0]!.bounds.min.x,
        world.effectRecipes[0]!.seed,
        cues[1]!.intensity.from,
      ], [-1, 7, 1], "emitted data does not alias the authored world or cue");

    const owner: { production: string; film: string } = {
      production: "p",
      film: "f",
    };
    const film: IAutoMovieCompiledEffect =
      AutoMovieEngineEffect.materializeCompiledEffects({
        type: "film",
        world,
        seedOwner: owner,
        fixedStepSeconds: 0.125,
        cues: [cues[1]!],
      })[0]!;
    assert.deepEqual([film.seed, film.fixedStepDuration, film.digest], [
        Number.parseInt(
          nodeCanonicalDigest({
            protocol: "automovie.film-effect-seed.v1",
            owner,
            cue: "a",
            recipe: filmEffectRecipe(),
            zone: filmEffectZone("yard"),
          }).slice(7, 20),
          16,
        ),
        0.125,
        nodeCanonicalDigest({ ...film, digest: undefined }),
      ], "film streams follow the film seed protocol and the supplied step");
    assert.deepEqual(film.seed === shot[0]!.seed, false, "owners separate seeds");
  });
});

describe("AutoMovieEngineEffect particle expansion", (): void => {
  /**
   * A localized effect can widen by individual particle age and stop growing at
   * landing.
   *
   * Scenarios:
   *
   * 1. Grow staggered particles from their initial extent, independent of seek
   *    order.
   * 2. Keep an omitted endpoint at its seeded extent and stop a retained stain's
   *    growth at landing.
   * 3. Admit the lower and upper endpoints and refuse illegal sizes at
   *    materialization.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify seeded particle size, staggered age growth, stopped stain growth, replay and admitted endpoint limits.
   * @evidence contracts/development/testing.md#behavioral-verification The test materializes localized effects and samples their actual particles at different ages and in varying seek order. It contrasts omitted and explicit expansion endpoints and probes refused sizes at the materializer.
   * @evidence contracts/development/testing.md#independent-expectations The fixture onset and age difference imply different sizes for staggered particles. The seeded fixed size is 0.1 without an endpoint. A landed stain holds its authored 0.4 extent at both queried times, independently of subsequent elapsed time.
   */
  test("A localized effect can widen by individual particle age and stop growing at landing", (): void => {
    const origin: IAutoMovieVector3 = { x: 0, y: 0.5, z: 0 };
    function compile(
      end?: number,
      ballistic: boolean = false,
    ): IAutoMovieCompiledEffect {
      const recipe: IAutoMovieEffectRecipe = filmEffectRecipe();
      recipe.emission = { rate: 2, burst: 1, duration: 1 };
      recipe.particle.lifetime = { min: 1, max: 1 };
      recipe.particle.size = {
        min: 0.1,
        max: 0.1,
        ...(end === undefined ? {} : { end }),
      };
      recipe.motion = {
        wind: { x: 0, y: 0, z: 0 },
        rise: ballistic ? -1 : 1,
        turbulence: 0,
        ...(ballistic
          ? {
              ballistic: {
                gravity: 0,
                floor: 0,
                retainStains: true,
                stainSizeMultiplier: 2,
              },
            }
          : {}),
      };
      const [effect]: IAutoMovieCompiledEffect[] =
        AutoMovieEngineEffect.materializeCompiledEffects({
          type: "film",
          world: {
            effectRecipes: [recipe],
            effectZones: [
              {
                id: "outlet",
                recipe: recipe.id,
                seed: 11,
                bounds: { min: origin, max: origin },
              },
            ],
          },
          seedOwner: { production: "production", film: "film" },
          fixedStepSeconds: 0.25,
          cues: [
            {
              id: "release",
              zone: "outlet",
              start: 1,
              end: 3,
              intensity: { from: 1, to: 1 },
            },
          ],
        });
      return effect;
    }

    const expanding: IAutoMovieCompiledEffect = compile(0.3);
    const older: IAutoMovieEffectSample = AutoMovieEngineEffect.sample(
      expanding,
      1.75,
    );
    const halfway: IAutoMovieEffectSample = AutoMovieEngineEffect.sample(
      expanding,
      1.5,
    );
    assert.ok(older.particles.length === 2 &&
        halfway.particles.length === 2 &&
        nclose(older.particles[0].size, 0.25) &&
        nclose(older.particles[1].size, 0.15) &&
        nclose(halfway.particles[0].size, 0.2) &&
        nclose(halfway.particles[1].size, 0.1), "different birth times produce different extents at one seek");

    const fixed: IAutoMovieCompiledEffect = compile();
    const stain: IAutoMovieCompiledEffect = compile(0.3, true);
    assert.ok(nclose(AutoMovieEngineEffect.sample(fixed, 1.75).particles[0].size, 0.1) &&
        nclose(AutoMovieEngineEffect.sample(stain, 1.5).particles[0].size, 0.4) &&
        nclose(AutoMovieEngineEffect.sample(stain, 2.25).particles[0].size, 0.4), "legacy extent stays fixed and the retained stain keeps its landing extent");

    const endpoints: readonly [number, number][] = [
      [0.1, 0.1],
      [20, 10.05],
    ];
    for (const [end, halfwaySize] of endpoints)
      assert.ok(nclose(
          AutoMovieEngineEffect.sample(compile(end), 1.5).particles[0].size,
          halfwaySize,
        ), `endpoint ${end} m is accepted and used at half life`);
    for (const invalid of [0.09, 20.01, Infinity])
      assert.ok(throwsError((): void => {
          compile(invalid);
        }, "Invalid effect final particle extent"), `final extent ${invalid} fails materialization`);
  });
});

describe("AutoMovieEngineEffect off-step cue bounds", (): void => {
  /**
   * A cue whose bounds fall between its simulation steps is active from its
   * authored start and not past its end.
   *
   * Scenarios:
   *
   * 1. Sample a 0.04 to 0.12 s cue on a 0.1 s step at the 24 fps frame seconds
   *    around it.
   * 2. Read the first active frame's time and its opening burst.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name a cue whose start and end both fall between simulation steps and the frames that read it.
   * @evidence contracts/development/testing.md#behavioral-verification The test materializes a real shot cue and samples it at the frame seconds before, inside and after its bounds.
   * @evidence contracts/development/testing.md#independent-expectations Frames 1/24 and 2/24 lie inside the half-open bounds and frames 0 and 3/24 outside them, so exactly the middle two are active; the first active frame precedes the first step after the start, so it samples the authored start and its burst.
   */
  test("a cue whose bounds fall between its simulation steps is active from its authored start and not past its end", (): void => {
    const flash: IAutoMovieCompiledEffect =
      AutoMovieEngineEffect.materializeCompiledEffects({
        type: "shot",
        world: filmEffectWorld(),
        contract: shotContractFixture("w"),
        fixedStepSeconds: 0.1,
        cues: [
          {
            id: "flash",
            zone: "yard",
            start: 0.04,
            end: 0.12,
            intensity: { from: 1, to: 1 },
          },
        ],
      })[0]!;
    const samples: IAutoMovieEffectSample[] = [0, 1, 2, 3].map(
      (source: number): IAutoMovieEffectSample =>
        AutoMovieEngineEffect.sample(flash, source / 24),
    );
    assert.deepEqual(samples.map((sample: IAutoMovieEffectSample): boolean => sample.active), [false, true, true, false], "simulation rounding neither drops the first owned frame nor extends the cue");
    assert.ok(nclose(samples[1]!.time, 0.04) && samples[1]!.particles.length === 2, "the first owned frame samples the opening burst at the authored start");
  });
});

describe("AutoMovieEngineEffect geometry queries", (): void => {
  const RECIPE: IAutoMovieEffectRecipe = {
    id: "fog",
    kind: "fog",
    seed: 1,
    emission: { rate: 10, burst: 5, duration: 2 },
    particle: {
      lifetime: { min: 1, max: 3 },
      size: { min: 0.1, max: 0.2 },
      color: "#ffffff",
      opacity: { min: 0.2, max: 0.6 },
    },
    motion: { wind: { x: 0, y: 0, z: 0 }, rise: 0, turbulence: 0 },
    budget: { maxParticles: 100, lodDistance: 1_000 },
    blend: "alpha",
  };

  /** A ten-metre cube of fog centred on the origin, active from 1 s to 3 s. */
  function effect(
    id: string,
    start: number,
    end: number,
  ): IAutoMovieCompiledEffect {
    return {
      version: 1,
      id,
      zone: "haze",
      kind: "fog",
      bounds: { min: { x: -5, y: -5, z: -5 }, max: { x: 5, y: 5, z: 5 } },
      seed: 7,
      recipe: RECIPE,
      start,
      end,
      intensity: { from: 1, to: 1 },
      fixedStepDuration: 0.25,
      digest: `sha256:${"e".repeat(64)}`,
    };
  }

  const FACING_NEGATIVE_Z: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

  /** Turned 45 degrees clockwise seen from above, so it looks toward +x and -z. */
  const TURNED_AWAY: IAutoMovieQuaternion = {
    x: 0,
    y: Math.sin(-Math.PI / 8),
    z: 0,
    w: Math.cos(Math.PI / 8),
  };

  function subject(
    id: string,
    x: number,
    y: number,
    z: number,
  ): IAutoMovieSceneNode {
    return {
      id,
      model: "prop",
      transform: {
        translation: { x, y, z },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      motion: null,
      pose: null,
    };
  }

  /** One subject inside the cube, and one just past each of its six faces. */
  const SUBJECTS: IAutoMovieSceneNode[] = [
    subject("inside", 0, 0, 0),
    subject("west", -6, 0, 0),
    subject("east", 6, 0, 0),
    subject("below", 0, -6, 0),
    subject("above", 0, 6, 0),
    subject("back", 0, 0, -6),
    subject("fore", 0, 0, 6),
  ];

  function storm(
    props: {
      effects?: IAutoMovieCompiledEffect[];
      camera?: { x: number; y: number; z: number };
      rotation?: IAutoMovieQuaternion;
      far?: number;
      cameraId?: string;
    } = {},
  ): IAutoMovieCompiledShotSource {
    return {
      eventSamples: [],
      scene: {
        id: "storm-scene",
        name: null,
        nodes: SUBJECTS,
        cameras: [
          {
            id: "cam",
            transform: {
              translation: props.camera ?? { x: 0, y: 0, z: 10 },
              rotation: props.rotation ?? FACING_NEGATIVE_Z,
              scale: { x: 1, y: 1, z: 1 },
            },
            fovY: 60,
            near: 0.1,
            far: props.far ?? 100,
            depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
          },
        ],
        lights: [],
      },
      motions: [],
      shot: {
        id: "storm",
        name: null,
        scene: "storm-scene",
        camera: props.cameraId ?? "cam",
        cameraMotion: null,
        performances: [],
        objectMotions: [],
        duration: 4,
      },
      models: [{ ...createModel(null), id: "prop" }],
      formations: [],
      instanceSets: [],
      formationMotions: [],
      formationSlotMotions: [],
      effects: props.effects ?? [effect("gust", 1, 3)],
    };
  }

  const PRODUCTION: Pick<IAutoMovieProductionDesign, "frameFormat"> = {
    frameFormat: { width: 200, height: 100, fps: 24, colorSpace: "srgb" },
  };

  function measure(
    request: Partial<Extract<IAutoMovieGeometryQuery, { query: "effect" }>>,
    shot: IAutoMovieCompiledShotSource = storm(),
    production: typeof PRODUCTION | null = PRODUCTION,
  ): Record<string, number | string | boolean> {
    const result: ReturnType<typeof AutoMovieEngineGeometryObservation.measure> =
      AutoMovieEngineGeometryObservation.measure({
        request: {
          query: "effect",
          zone: "haze",
          shot: "storm",
          time: 2,
          ...request,
        },
        design: {
          production,
          world: null,
          formations: new Map(),
          shots: new Map(),
        },
        compiled: new Map([["storm", shot]]),
      });
    if (!result.success || result.value.kind !== "measurement")
      throw new Error("a measurement was expected");
    return result.value.values;
  }

  /**
   * An effect query samples its zone's compiled stream at the asked time and
   * reports density, subject-root inclusion and camera-ray intersection proxies.
   *
   * The stream's own sampler decides its particles; this query composes them.
   * Every composed value is hand arithmetic on the ten-metre cube: its volume is
   * 1,000 cubic metres, a camera ten metres out on +z looking down -Z passes
   * through ten metres of it and stands ten metres from its centre, and density
   * times that length times the peak opacity is the visibility risk.
   *
   * Scenarios:
   *
   * 1. At 2 s, inside the cue, the stream is active with the sampler's particles;
   *    density, opacity range, camera distance, crossing length, risk and the
   *    representative frame follow by hand, and of seven subjects only the one
   *    inside the cube is counted, each of the other six lying past a different
   *    face.
   * 2. Without subjects none are counted. At half a second, outside the cue, the
   *    zone's only stream is still the one measured and it is inactive.
   * 3. The crossing length stops at the camera's far plane, is zero for a camera
   *    beside the cube looking parallel to one of its faces, and zero for a
   *    camera looking away from it.
   * 4. A zone with no stream, a time between two streams of one zone, an invalid or
   *    late time, an absent shot, an absent camera, a missing production frame
   *    format, and a subject list too long or repeated each refuse.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the actual effect geometry query on authored compiled cues, observing activity/count, density/opacity, camera distance/ray intersection, capped visibility-risk proxy, subject-root inclusion and named query refusals.
   * @evidence contracts/development/testing.md#independent-expectations Literal cube dimensions, six exterior roots and camera placements determine volume, crossing and inclusion arithmetic independently. Particle count deliberately comes from the same maintained sampler to test composition rather than independently certify its distribution; no pixel occlusion, rendered fog or visual acceptance is observed.
   * @evidence contracts/development/common.md#meaningful-documentation An active stream counts particles in the observed subjects, while no subjects and an out-of-cue time exercise empty cases. Crossing length clips at camera range, and missing or unsupported stream requests refuse.
   */
  test("an effect query samples its zone's compiled stream at the asked time and reports density, subject-root inclusion and camera-ray intersection proxies", (): void => {
    const reference: IAutoMovieEffectSample = AutoMovieEngineEffect.sample(
      effect("gust", 1, 3),
      2,
      10,
    );
    const inside: ReturnType<typeof measure> = measure({
      subjects: SUBJECTS.map((node: IAutoMovieSceneNode): string => node.id),
    });
    const count: number = reference.particles.length;
    assert.deepEqual(namedFacts([
        [
          "sampledParticles",
          (): boolean =>
            count > 0 && inside.particleCount === count && inside.active === true,
        ],
        [
          "sampledTime",
          (): boolean =>
            nclose(inside.sampledTime as number, 2, 0) &&
            inside.representativeFrame === 48,
        ],
        [
          "cap",
          (): boolean =>
            inside.particleCap === 100 &&
            nclose(inside.intensity as number, 1, 0),
        ],
        [
          "density",
          (): boolean => nclose(inside.density as number, count / 1_000, 1e-15),
        ],
        [
          "opacity",
          (): boolean =>
            nclose(inside.minimumOpacity as number, 0.2, 1e-15) &&
            nclose(inside.maximumOpacity as number, 0.6, 1e-15),
        ],
        [
          "cameraDistance",
          (): boolean => nclose(inside.cameraDistance as number, 10, 0),
        ],
        [
          "crossing",
          (): boolean =>
            nclose(inside.cameraIntersectionLength as number, 10, 1e-12),
        ],
        [
          "risk",
          (): boolean =>
            nclose(
              inside.visibilityRisk as number,
              Math.min(1, (count / 1_000) * 10 * 0.6),
              1e-12,
            ),
        ],
        [
          "subjects",
          (): boolean => inside.subjectCount === 7 && inside.subjectsInside === 1,
        ],
        [
          "digest",
          (): boolean => inside.effectDigest === `sha256:${"e".repeat(64)}`,
        ],
      ]), {
        sampledParticles: true,
        sampledTime: true,
        cap: true,
        density: true,
        opacity: true,
        cameraDistance: true,
        crossing: true,
        risk: true,
        subjects: true,
        digest: true,
      }, "an effect query composes the sampled stream with hand geometry");

    const early: ReturnType<typeof measure> = measure({ time: 0.5 });
    assert.deepEqual(namedFacts([
        [
          "noSubjects",
          (): boolean =>
            measure({}).subjectCount === 0 && measure({}).subjectsInside === 0,
        ],
        [
          "onlyStreamInactive",
          (): boolean =>
            early.active === false &&
            early.particleCount === 0 &&
            early.representativeFrame === 12,
        ],
        [
          "farPlane",
          (): boolean =>
            nclose(
              measure({}, storm({ far: 12 })).cameraIntersectionLength as number,
              7,
              1e-12,
            ),
        ],
        [
          "besideAndParallel",
          (): boolean =>
            nclose(
              measure({}, storm({ camera: { x: 7, y: 0, z: 10 } }))
                .cameraIntersectionLength as number,
              0,
              0,
            ),
        ],
        [
          "endpointTouchHasNoLength",
          (): boolean =>
            nclose(
              measure({}, storm({ far: 5 })).cameraIntersectionLength as number,
              0,
              0,
            ),
        ],
        [
          "lookingAway",
          (): boolean =>
            nclose(
              measure(
                {},
                storm({ camera: { x: 7, y: 0, z: 10 }, rotation: TURNED_AWAY }),
              ).cameraIntersectionLength as number,
              0,
              0,
            ),
        ],
      ]), {
        noSubjects: true,
        onlyStreamInactive: true,
        farPlane: true,
        besideAndParallel: true,
        endpointTouchHasNoLength: true,
        lookingAway: true,
      }, "an effect query measures the only stream of its zone and clips the camera ray");

    assert.deepEqual(namedFacts([
        [
          "noStream",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> => measure({ zone: "calm" }),
              'Shot "storm" has no compiled effect cue for zone "calm"',
            ),
        ],
        [
          "betweenStreams",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure(
                  { time: 0.5 },
                  storm({
                    effects: [effect("gust", 1, 3), effect("squall", 3.5, 4)],
                  }),
                ),
              'Shot "storm" has no unambiguous effect cue for zone "haze" at 0.5s',
            ),
        ],
        [
          "negativeTime",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> => measure({ time: -1 }),
              "Effect sample time -1 is invalid",
            ),
        ],
        [
          "lateTime",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> => measure({ time: 5 }),
              'Effect sample time 5 exceeds shot "storm" duration 4',
            ),
        ],
        [
          "absentShot",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> => measure({ shot: "calm-shot" }),
              'Shot "calm-shot" has no current compiled source',
            ),
        ],
        [
          "absentCamera",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({}, storm({ cameraId: "gone" })),
              'Shot "storm" has no current compiled camera "gone"',
            ),
        ],
        [
          "noProduction",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> => measure({}, storm(), null),
              "Effect measurement requires current production frame format. Restore production design and compile.",
            ),
        ],
        [
          "tooManySubjects",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({
                  subjects: Array.from(
                    { length: 257 },
                    (_: unknown, index: number): string => `subject-${index}`,
                  ),
                }),
              "at most 256 unique compiled scene-node ids",
            ),
        ],
        [
          "repeatedSubjects",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({ subjects: ["inside", "inside"] }),
              "at most 256 unique compiled scene-node ids",
            ),
        ],
      ]), {
        noStream: true,
        betweenStreams: true,
        negativeTime: true,
        lateTime: true,
        absentShot: true,
        absentCamera: true,
        noProduction: true,
        tooManySubjects: true,
        repeatedSubjects: true,
      }, "an effect query refuses what it cannot measure");
  });
});

describe("AutoMovieEngineEffect compiled impact sprays", (): void => {
  /**
   * A three-dimensional spray keeps its declared visible opacity, lands as
   * enlarged persistent stains and rejects malformed transport.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes a 3D spray at early time and retained floor stains at late time, with invalid gravity and stain scale refused.
   * @evidence contracts/development/testing.md#behavioral-verification Compiles two typed solver-receipt recipes differing in stain retention, samples each at 1.2 s and 20 s, and submits two malformed transports.
   * @evidence contracts/development/testing.md#independent-expectations The fixture requires at least 0.1 m height spread, its constant opacity, and late stains at y = 0.002 scaled by 2.3. The other recipe yields an empty late sample.
   */
  test("A three-dimensional spray keeps its declared visible opacity, lands as enlarged persistent stains and rejects malformed transport", (): void => {
    const receipt: IAutoMovieContactReceipt = {
      id: "controlled-surface",
      source: "solver",
      start: 1,
      end: 1,
      a: { body: "tool", bone: "root", shape: "surface", material: "solid" },
      b: { body: "panel", bone: "root", shape: "surface", material: "coating" },
      point: { x: 0, y: 1, z: 0 },
      normal: { x: -1, y: 0, z: 0 },
      impulse: 1,
      separation: -0.01,
      compression: 0.01,
    };
    const streams: ReturnType<typeof AutoMovieEnginePhysics.compileImpactEffects> = [
      false,
      true,
    ].flatMap(
      (retainStains: boolean): ReturnType<typeof AutoMovieEnginePhysics.compileImpactEffects> => {
        const recipe: IAutoMovieEffectRecipe = {
          id: retainStains ? "settling-coating" : "evaporating-spray",
          kind: "spray",
          seed: 1,
          emission: { rate: 0, burst: 1, duration: 1 / 120 },
          particle: {
            lifetime: { min: 1, max: 1 },
            size: { min: 0.02, max: 0.03 },
            color: "#335577",
            opacity: { min: 0.8, max: 0.8, envelope: "constant" },
          },
          motion: {
            wind: { x: 0, y: 0, z: 0 },
            rise: 0,
            turbulence: 0.5,
            ballistic: {
              gravity: 9.81,
              floor: 0.002,
              retainStains,
              velocitySpread: { x: 0, y: 0.8, z: 0 },
              stainSizeMultiplier: 2.3,
            },
          },
          budget: { maxParticles: 64, lodDistance: 100 },
          blend: "alpha",
        };
        return AutoMovieEnginePhysics.compileImpactEffects({
          contacts: [receipt],
          geometricImpulses: {},
          recipe,
          end: 30,
          fixedStepDuration: 1 / 120,
          particlesPerImpulse: 40,
          speedPerImpulse: 2,
          upwardFraction: 0.5,
          maximumEffects: 1,
        });
      },
    );
    const findings: string[] = [];
    for (const stream of streams) {
      const early: IAutoMovieEffectSample = AutoMovieEngineEffect.sample(
        stream,
        1.2,
      );
      const heights: number[] = early.particles.map(
        (particle: (typeof early.particles)[number]): number =>
          particle.position.y,
      );
      if (Math.max(...heights) - Math.min(...heights) < 0.1)
        findings.push(`${stream.id}: flat spray`);
      if (
        !early.particles.every(
          (particle: (typeof early.particles)[number]): boolean =>
            particle.opacity === stream.recipe.particle.opacity.min,
        )
      )
        findings.push(
          `${stream.id}: opacity differs from declared constant envelope`,
        );
      const late: IAutoMovieEffectSample = AutoMovieEngineEffect.sample(
        stream,
        20,
      );
      if (stream.recipe.motion.ballistic!.retainStains) {
        if (
          late.particles.length !== stream.recipe.emission.burst ||
          !late.particles.every(
            (particle: (typeof late.particles)[number]): boolean =>
              particle.position.y === 0.002 &&
              particle.normal?.y === 1 &&
              particle.size >= stream.recipe.particle.size.min * 2.3 &&
              particle.size <= stream.recipe.particle.size.max * 2.3,
          )
        )
          findings.push(`${stream.id}: missing or undersized persistent stains`);
      } else if (late.particles.length !== 0)
        findings.push(`${stream.id}: airborne spray survives its lifetime`);
    }
    const source: ReturnType<typeof AutoMovieEnginePhysics.compileImpactEffects>[number] = streams[0]!;
    const invalid: ((recipe: IAutoMovieEffectRecipe) => void)[] = [
      (recipe: IAutoMovieEffectRecipe): void => {
        recipe.motion.ballistic!.gravity = -1;
      },
      (recipe: IAutoMovieEffectRecipe): void => {
        recipe.motion.ballistic!.stainSizeMultiplier = 0;
      },
    ];
    for (const [index, change] of invalid.entries()) {
      const recipe: IAutoMovieEffectRecipe = structuredClone(source.recipe);
      change(recipe);
      let refused: boolean = false;
      try {
        AutoMovieEnginePhysics.compileImpactEffects({
          contacts: [
            {
              id: "receipt",
              source: "solver",
              start: 1,
              end: 1,
              a: { body: "a", bone: "root", shape: "surface", material: "solid" },
              b: { body: "b", bone: "root", shape: "surface", material: "solid" },
              point: { x: 0, y: 1, z: 0 },
              normal: { x: 1, y: 0, z: 0 },
              impulse: 1,
              separation: 0,
              compression: 0,
            },
          ],
          geometricImpulses: {},
          recipe,
          end: 3,
          fixedStepDuration: 1 / 120,
          particlesPerImpulse: 1,
          speedPerImpulse: 1,
          upwardFraction: 1,
          maximumEffects: 1,
        });
      } catch (error: unknown) {
        // Only the transport's own refusal counts; any other error is a crash.
        refused =
          error instanceof Error &&
          error.message === "Invalid effect ballistic transport";
      }
      if (!refused) findings.push(`invalid transport ${index} not refused as invalid transport`);
    }
    assert.deepEqual(findings, [], "all measured spray, stain and refusal outcomes");
  });
});

describe("AutoMovieEngineEffect compiled particle retention", (): void => {
  /**
   * Retention cannot resurrect a particle after its declared lifetime.
   *
   * Scenarios:
   *
   * 1. A stain formed before expiry remains on later seeks.
   * 2. Landing at or after expiry produces no later stain.
   * 3. Random read order preserves the complete lifecycle.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains that stain retention begins only when the particle lands before expiry and is stable under random seeks.
   * @evidence contracts/development/testing.md#behavioral-verification Materializes one ballistic cue for each of three fixed elevations, then samples early, after expiry and out of chronological order.
   * @evidence contracts/development/testing.md#independent-expectations The independent free-fall time √(2h/9.81) puts landings before, at or after the 1 s lifetime. Only the first gives a persistent floor sample.
   */
  test("retention cannot resurrect a particle after its declared lifetime", (): void => {
    for (const height of [0.1, 9.81 / 2, 100]) {
      const recipe: IAutoMovieEffectRecipe = {
        id: "lifecycle",
        kind: "spray",
        seed: 1,
        emission: { rate: 0, burst: 1, duration: 0.1 },
        particle: {
          lifetime: { min: 1, max: 1 },
          size: { min: 0.01, max: 0.01 },
          color: "#335577",
          opacity: { min: 1, max: 1, envelope: "constant" },
        },
        motion: {
          wind: { x: 0, y: 0, z: 0 },
          rise: 0,
          turbulence: 0,
          ballistic: { gravity: 9.81, floor: 0, retainStains: true },
        },
        budget: { maxParticles: 1, lodDistance: 100 },
        blend: "alpha",
      };
      const effect: IAutoMovieCompiledEffect =
        AutoMovieEngineEffect.materializeCompiledEffects({
          type: "film",
          world: {
            effectRecipes: [recipe],
            effectZones: [
              {
                id: recipe.id,
                recipe: recipe.id,
                seed: 1,
                bounds: {
                  min: { x: 0, y: height, z: 0 },
                  max: { x: 0, y: height, z: 0 },
                },
              },
            ],
          },
          seedOwner: { production: "independent-lifecycle", film: "surface" },
          fixedStepSeconds: 1 / 120,
          cues: [
            {
              id: "lifecycle",
              zone: recipe.id,
              start: 0,
              end: 10,
              intensity: { from: 1, to: 1 },
            },
          ],
        })[0]!;
      const sample = AutoMovieEngineEffect.prepareSample(effect);
      const late: IAutoMovieEffectSample = sample(8);
      const landedLive: boolean = Math.sqrt((2 * height) / 9.81) < 1;
      assert.deepEqual(late.particles.length, landedLive ? 1 : 0, "only a live landing can retain a stain");
      if (landedLive)
        assert.ok(Math.abs(late.particles[0]!.position.y) < PhysicalTolerance.ROUNDING, "retained stain stays at its declared floor");
      assert.deepEqual(sample(0.1).particles.length, 1, "live airborne sample is present before expiry");
      if (!landedLive)
        assert.deepEqual(sample(2).particles.length, 0, "expired airborne sample remains absent");
      sample(0.5);
      assert.deepEqual(JSON.stringify(sample(8)), JSON.stringify(late), "late lifecycle is seek-order independent");
    }
  });
});
