import assert from "node:assert/strict";
import { type AutoMovieChannelValueType, type AutoMovieInterpolation, type IAutoMovieCamera, type IAutoMovieCameraInspection, type IAutoMovieCameraIntent, type IAutoMovieClip, type IAutoMovieColor, type IAutoMovieConstraintViolation, type IAutoMovieHeightRule, type IAutoMovieInteractionEvent, IAutoMovieMotion, IAutoMovieScene, type IAutoMovieSceneEnvironment, type IAutoMovieScriptNode, IAutoMovieShot, type IAutoMovieShotCoverage, type IAutoMovieTrack, type IAutoMovieTransform, type IAutoMovieConstraintValidation } from "@automovie/interface";
import { describe, test } from "vitest";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { validationHasNoWarnings } from "../internal/test/archetypes/validationHasNoWarnings";
import { validationHasWarning } from "../internal/test/archetypes/validationHasWarning";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import { joint } from "../internal/test/engine/joint";
import { keyframe } from "../internal/test/engine/keyframe";
import { makeMotion } from "../internal/test/engine/makeMotion";
import { makePose } from "../internal/test/engine/makePose";
import { createScriptTreeFixture } from "../internal/test/validation/createScriptTreeFixture";
import { validationSpaceFixtures } from "../internal/test/validation/validationSpaceFixtures";
import { AutoMovieEngineViolationCollector } from "../internal/validation-diagnostics/AutoMovieEngineViolationCollector";
import { AutoMovieEngineProductionValidation } from "./AutoMovieEngineProductionValidation";

describe("AutoMovieEngineProductionValidation", (): void => {
  test("camera inspection reports the strongest available evidence for a framed subject", (): void => {
    const witnesses: IAutoMovieCameraInspection.IWitnesses = {
      blocked: 0,
      clear: 1,
    };
    const pixels: IAutoMovieCameraInspection.IPixels = {
      isolated: 8,
      visible: 6,
    };
    const exclusions: IAutoMovieCameraInspection.Framing[] = [
      "outside",
      "before-near",
      "past-far",
    ];
    assert.deepEqual(
      exclusions.map(
        (
          framing: IAutoMovieCameraInspection.Framing,
        ): IAutoMovieCameraInspection.IResult =>
          AutoMovieEngineProductionValidation.classifyAutoMovieCameraInspection({
            framing,
            pixels,
            witnesses,
          }),
      ),
      exclusions.map(
        (
          framing: IAutoMovieCameraInspection.Framing,
        ): IAutoMovieCameraInspection.IResult => ({
          framing,
          occlusion: { status: "not-applicable" },
        }),
      ),
      "occlusion cannot be graded when the subject is excluded",
    );
    assert.deepEqual(
      AutoMovieEngineProductionValidation.classifyAutoMovieCameraInspection({
        framing: "crosses-side",
        pixels,
        witnesses,
      }),
      {
        framing: "crosses-side",
        occlusion: { status: "measured", pixels, ratio: 0.25 },
      },
      "valid pixels take precedence over witnesses without an admitted limit",
    );
    assert.deepEqual(
      [
        AutoMovieEngineProductionValidation.classifyAutoMovieCameraInspection({
          framing: "possible",
          pixels: { isolated: 8, visible: -1 },
          witnesses,
        }),
        AutoMovieEngineProductionValidation.classifyAutoMovieCameraInspection({
          framing: "possible",
          pixels: { isolated: 8, visible: 9 },
          witnesses: { blocked: 1, clear: 0 },
        }),
        AutoMovieEngineProductionValidation.classifyAutoMovieCameraInspection({
          framing: "possible",
          witnesses: { blocked: 0, clear: 0 },
        }),
      ].map(
        (
          result: IAutoMovieCameraInspection.IResult,
        ): IAutoMovieCameraInspection.IOcclusion => result.occlusion,
      ),
      [
        { status: "witnesses", samples: witnesses },
        { status: "witnesses", samples: { blocked: 1, clear: 0 } },
        { status: "unmeasured" },
      ],
      "a blocked-only and a clear-only witness can each describe sparse evidence",
    );
    const classify = AutoMovieEngineProductionValidation.classifyAutoMovieCameraInspection;
    assert.deepEqual(
      classify({ framing: "possible", witnesses: { blocked: -1, clear: 2 } })
        .occlusion.status,
      "unmeasured",
      "negative ray counts establish no grade",
    );
  });

  test("applies the same light-placement bounds to scenes and artifacts", (): void => {
    /** The white every staged light emits, with no stated alpha or hex. */
    const WHITE: IAutoMovieColor = { r: 1, g: 1, b: 1, a: null, hex: null };

    /** The identity placement every staged object starts from. */
    function transform(): IAutoMovieTransform {
      return {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      };
    }

    /** One scene light of each kind, so the placement split has all three cases. */
    function scene(): IAutoMovieScene {
      return {
        id: "sc",
        name: null,
        nodes: [],
        cameras: [
          {
            id: "cam",
            transform: transform(),
            fovY: 50,
            near: 0.1,
            far: 100,
            depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
          },
        ],
        lights: [
          {
            id: "key",
            transform: transform(),
            color: WHITE,
            intensity: 1,
            type: "spot",
            range: 10,
            coneAngle: 30,
          },
          {
            id: "sun",
            transform: transform(),
            color: WHITE,
            intensity: 3,
            type: "directional",
          },
          {
            id: "bulb",
            transform: transform(),
            color: WHITE,
            intensity: 1,
            type: "point",
            range: 5,
          },
        ],
      };
    }

    /** A shot carrying exactly one light-motion track, so a case reports only it. */
    function shot(track: IAutoMovieTrack): IAutoMovieShot {
      return {
        id: "opening",
        name: null,
        scene: "sc",
        camera: "cam",
        duration: 4,
        // Every field the validator dereferences is present and well formed, so a
        // case that expects a CLEAN verdict is reporting on its track and nothing
        // else: an omitted `cameraMotion` or `objectMotions` is itself a violation.
        cameraMotion: null,
        objectMotions: [],
        performances: [],
        lightMotions: [
          {
            id: "placement",
            name: null,
            duration: 4,
            loop: "none",
            tracks: [track],
          },
        ],
      };
    }

    /** One pointer track on a light property. */
    function track(
      pointer: string,
      valueType: AutoMovieChannelValueType,
      times: number[],
      values: number[],
      interpolation: AutoMovieInterpolation = "linear",
    ): IAutoMovieTrack {
      return {
        channel: { kind: "pointer", pointer, valueType },
        times,
        values,
        interpolation,
      };
    }

    /** The artifact gate's verdict on a shot carrying only `one`. */
    function verdict(one: IAutoMovieTrack): IAutoMovieConstraintValidation {
      return AutoMovieEngineProductionValidation.validateShotArtifact(
        shot(one),
        scene(),
        null,
      );
    }

    /** Whether any violation's path starts with `prefix`. */
    function reportsAt(one: IAutoMovieTrack, prefix: string): boolean {
      const validation: IAutoMovieConstraintValidation = verdict(one);
      return (
        validation.success === false &&
        validation.errors.some(
          (entry: IAutoMovieConstraintViolation): boolean =>
            entry.path.startsWith(prefix),
        )
      );
    }

    /** Whether any violation's message mentions the joint unit-quaternion rule. */
    function reportsNonUnit(one: IAutoMovieTrack): boolean {
      const validation: IAutoMovieConstraintValidation = verdict(one);
      return (
        validation.success === false &&
        validation.errors.some(
          (entry: IAutoMovieConstraintViolation): boolean =>
            entry.expected.includes("unit quaternion"),
        )
      );
    }

    /** Whether the gate admits a shot carrying only `one`. */
    function accepts(one: IAutoMovieTrack): boolean {
      return verdict(one).success === true;
    }

    /** A quarter turn about Y, the unit quaternion a swinging light is keyed with. */
    const QUARTER_TURN: number[] = [0, Math.SQRT1_2, 0, Math.SQRT1_2];

    const IDENTITY: number[] = [0, 0, 0, 1];

    // the kind split.
    assert.deepEqual(
      namedFacts([
        [
          "spotTakesPosition",
          (): boolean =>
            accepts(
              track("/lights/key/position", "vec3", [0, 4], [0, 0, 0, 1, 2, 3]),
            ),
        ],
        [
          "spotTakesRotation",
          (): boolean =>
            accepts(
              track(
                "/lights/key/rotation",
                "quaternion",
                [0, 4],
                [...IDENTITY, ...QUARTER_TURN],
              ),
            ),
        ],
        [
          "sunTakesRotation",
          (): boolean =>
            accepts(
              track(
                "/lights/sun/rotation",
                "quaternion",
                [0, 4],
                [...IDENTITY, ...QUARTER_TURN],
              ),
            ),
        ],
        [
          "sunRefusesPosition",
          (): boolean =>
            reportsAt(
              track("/lights/sun/position", "vec3", [0, 4], [0, 0, 0, 1, 2, 3]),
              "$input.lightMotions[0].tracks[0].channel.pointer",
            ),
        ],
        [
          "bulbTakesPosition",
          (): boolean =>
            accepts(
              track("/lights/bulb/position", "vec3", [0, 4], [0, 0, 0, 1, 2, 3]),
            ),
        ],
        [
          "bulbRefusesRotation",
          (): boolean =>
            reportsAt(
              track(
                "/lights/bulb/rotation",
                "quaternion",
                [0, 4],
                [...IDENTITY, ...QUARTER_TURN],
              ),
              "$input.lightMotions[0].tracks[0].channel.pointer",
            ),
        ],
      ]),
      {
        spotTakesPosition: true,
        spotTakesRotation: true,
        sunTakesRotation: true,
        sunRefusesPosition: true,
        bulbTakesPosition: true,
        bulbRefusesRotation: true,
      },
      "placement is admitted where the kind carries it and refused where it does not",
    );

    // the joint rule, on both payload layouts, and the value type in front.
    assert.deepEqual(
      namedFacts([
        [
          "refusesNonUnitLinearKey",
          (): boolean =>
            reportsNonUnit(
              track(
                "/lights/key/rotation",
                "quaternion",
                [0, 4],
                [...IDENTITY, 0, 0, 0, 0.5],
              ),
            ),
        ],
        [
          "refusesNonUnitCubicKey",
          (): boolean =>
            reportsNonUnit(
              track(
                "/lights/key/rotation",
                "quaternion",
                [0, 4],
                [
                  // in-tangent, value, out-tangent per keyframe; only the values
                  // carry the rule, and the second one is not a rotation.
                  ...[0, 0, 0, 0],
                  ...IDENTITY,
                  ...[0, 0, 0, 0],
                  ...[0, 0, 0, 0],
                  ...[0, 0, 0, 0.5],
                  ...[0, 0, 0, 0],
                ],
                "cubicspline",
              ),
            ),
        ],
        [
          "refusesMisdeclaredValueType",
          (): boolean =>
            reportsAt(
              track(
                "/lights/key/rotation",
                "vec4",
                [0, 4],
                [...IDENTITY, ...QUARTER_TURN],
              ),
              "$input.lightMotions[0].tracks[0].channel.valueType",
            ),
        ],
        // Located at the component, not at the keyframe. A `w` of 2 is out of
        // `[-1, 1]` AND not unit length, and the joint rule reports the whole
        // value at `.values`; only the per-component range can report the eighth
        // number, so naming its index is what says the range rule is still there
        // rather than subsumed by the rule beside it.
        [
          "refusesOutOfRangeComponent",
          (): boolean =>
            reportsAt(
              track(
                "/lights/key/rotation",
                "quaternion",
                [0, 4],
                [...IDENTITY, 0, 0, 0, 2],
              ),
              "$input.lightMotions[0].tracks[0].values[7]",
            ),
        ],
      ]),
      {
        refusesNonUnitLinearKey: true,
        refusesNonUnitCubicKey: true,
        refusesMisdeclaredValueType: true,
        refusesOutOfRangeComponent: true,
      },
      "a rotation key that is not unit length is refused on either layout",
    );

    // a place in the world has no ceiling.
    assert.equal(
      accepts(
        track(
          "/lights/key/position",
          "vec3",
          [0, 4],
          [-1e6, -1e6, -1e6, 1e6, 1e6, 1e6],
        ),
      ),
      true,
      "a position track carries a place in the world, with no range to leave",
    );

    // renormalization exempts the rotation interior, and only it.
    assert.deepEqual(
      namedFacts([
        [
          "acceptsWildRotationTangents",
          (): boolean =>
            accepts(
              track(
                "/lights/key/rotation",
                "quaternion",
                [0, 4],
                [
                  ...[0, 0, 0, 0],
                  ...IDENTITY,
                  ...[50, 50, 50, 50],
                  ...[-50, -50, -50, -50],
                  ...QUARTER_TURN,
                  ...[0, 0, 0, 0],
                ],
                "cubicspline",
              ),
            ),
        ],
        [
          "refusesScalarDipBelowZero",
          (): boolean =>
            reportsAt(
              // Two in-range keys whose tangents drive the Hermite to -4 halfway
              // between them: an intensity no light can hold.
              track(
                "/lights/key/intensity",
                "scalar",
                [0, 2],
                [0, 1, -10, 10, 1, 0],
                "cubicspline",
              ),
              "$input.lightMotions[0].tracks[0].values",
            ),
        ],
      ]),
      { acceptsWildRotationTangents: true, refusesScalarDipBelowZero: true },
      "the cubic interior is exempt where playback renormalizes and refused where it does not",
    );

    // malformed shapes are refused without an additional unit-length fault.
    assert.deepEqual(
      namedFacts([
        [
          "unevenIsNotAlsoNonUnit",
          (): boolean =>
            !reportsNonUnit(
              track(
                "/lights/key/rotation",
                "quaternion",
                [0, 4],
                [...IDENTITY, 0, 0],
              ),
            ),
        ],
        [
          "unevenStillRefused",
          (): boolean =>
            reportsAt(
              track(
                "/lights/key/rotation",
                "quaternion",
                [0, 4],
                [...IDENTITY, 0, 0],
              ),
              "$input.lightMotions[0].tracks[0].values",
            ),
        ],
        // A payload of no numbers is not asserted to escape the joint rule: the
        // rule walks keyframes, and an empty payload states none for it to walk,
        // so no reading of it could ever produce one. The uneven payload above is
        // the case that can, since a rule reading its trailing part as a keyframe
        // would report exactly what that fact refuses.
        [
          "emptyStillRefused",
          (): boolean =>
            reportsAt(
              track("/lights/key/rotation", "quaternion", [0, 4], []),
              "$input.lightMotions[0].tracks[0].values",
            ),
        ],
      ]),
      {
        unevenIsNotAlsoNonUnit: true,
        unevenStillRefused: true,
        emptyStillRefused: true,
      },
      "malformed payloads are refused and incomplete rotation keys avoid unit faults",
    );
    const tiny: number = 2 ** -45;
    assert.equal(
      reportsAt(
        track(
          "/lights/key/intensity",
          "scalar",
          [0, 1],
          [0, 0, -tiny, tiny, 0, 0],
          "cubicspline",
        ),
        "$input.lightMotions[0].tracks[0].values",
      ),
      true,
      "tiny nonzero cubic dip cannot be discarded by an absolute derivative floor",
    );
    assert.equal(
      accepts(
        track(
          "/lights/key/intensity",
          "scalar",
          [0, 1],
          [0, 0, tiny, -tiny, 0, 0],
          "cubicspline",
        ),
      ),
      true,
      "opposite tiny tangents keep nonnegative intensity admitted",
    );
  });

  test("reports independent background, exposure and intensity faults", (): void => {
    const base: IAutoMovieSceneEnvironment = {
      image: null,
      background: { r: 0, g: 0, b: 0, a: null, hex: "#000000" },
      intensity: 0,
      rotationDeg: -720,
      exposure: Number.MIN_VALUE,
      toneMapping: "none",
      shadows: { enabled: false, type: "vsm" },
    };
    assert.deepEqual(
      AutoMovieEngineProductionValidation.validateSceneEnvironment({
        environment: base,
      }),
      { success: true, value: null },
      "valid lower boundaries are admitted",
    );
    const failed: IAutoMovieConstraintValidation = AutoMovieEngineProductionValidation.validateSceneEnvironment(
      {
        environment: {
          ...base,
          image: "studio.hdr",
          background: { r: 0, g: 0, b: 0, a: null, hex: "#ffffff" },
          intensity: -1,
          exposure: 0,
        },
      },
    );
    if (failed.success)
      throw new Error("The contradictory environment must be refused");
    assert.deepEqual(
      failed.errors.map(({ kind, path }) => [kind, path]),
      [
        ["type", "$input.background"],
        ["type", "$input.background.hex"],
        ["range", "$input.intensity"],
        ["range", "$input.exposure"],
      ],
      "the authored fields receive independent failures",
    );
  });

  test("reports each unresolved or out-of-range shot field", (): void => {
    /** The identity placement every staged object starts from. */
    function transform(): IAutoMovieTransform {
      return {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      };
    }

    /** A scene camera looking from the origin with the given vertical field. */
    function camera(id: string, fovY: number): IAutoMovieCamera {
      return {
        id,
        transform: transform(),
        fovY,
        near: 0.1,
        far: 100,
        depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
      };
    }

    /** A scene the shot validator cross-references without complaint. */
    function scene(): IAutoMovieScene {
      return {
        id: "sc",
        name: null,
        nodes: [
          {
            id: "hero",
            model: "m",
            transform: transform(),
            motion: null,
            pose: null,
          },
        ],
        cameras: [camera("cam", 50), camera("wide", 70)],
        lights: [
          {
            id: "key",
            transform: transform(),
            color: { r: 1, g: 1, b: 1, a: null, hex: null },
            intensity: 1,
            type: "spot",
            range: 10,
            coneAngle: 30,
          },
        ],
      };
    }

    /** A shot the validator accepts, so each case reports only what it broke. */
    function shot(overrides: Partial<IAutoMovieShot> = {}): IAutoMovieShot {
      return {
        id: "opening",
        name: null,
        scene: "sc",
        camera: "cam",
        cameraMotion: null,
        performances: [],
        objectMotions: [],
        duration: 2,
        ...overrides,
      };
    }

    /** An event the validator accepts. */
    function event(
      overrides: Partial<IAutoMovieInteractionEvent> = {},
    ): IAutoMovieInteractionEvent {
      return {
        id: "contact-1",
        kind: "contact",
        source: "collisionSolver",
        time: 1,
        actor: null,
        target: null,
        object: null,
        reaction: null,
        point: null,
        actionIndex: null,
        ...overrides,
      };
    }

    /** A camera intent span the validator accepts. */
    function intent(
      overrides: Partial<IAutoMovieCameraIntent> = {},
    ): IAutoMovieCameraIntent {
      return {
        start: 0,
        framing: "medium",
        move: "static",
        focus: null,
        focalLength: null,
        ...overrides,
      };
    }

    /**
     * A coverage take the validator accepts.
     *
     * Coverage plays another angle, so its camera is never the shot's own `cam`.
     */
    function take(
      overrides: Partial<IAutoMovieShotCoverage> = {},
    ): IAutoMovieShotCoverage {
      return {
        camera: "wide",
        cameraMotion: null,
        cameraIntent: [],
        ...overrides,
      };
    }

    /**
     * A light-time clip the validator accepts.
     *
     * The scene stages `key` as a spot light, so `/lights/key/intensity` addresses
     * a property that light actually carries.
     */
    function lightClip(overrides: Partial<IAutoMovieTrack> = {}): IAutoMovieClip {
      return {
        id: "key-fade",
        name: null,
        duration: 2,
        loop: "none",
        tracks: [
          {
            channel: {
              kind: "pointer",
              pointer: "/lights/key/intensity",
              valueType: "scalar",
            },
            times: [0, 1],
            values: [1, 0],
            interpolation: "linear",
            ...overrides,
          },
        ],
      };
    }

    /** An empty object clip with the given id. */
    function objectClip(id: string): IAutoMovieClip {
      return { id, name: null, duration: 1, loop: "none", tracks: [] };
    }

    function pathsOf(validation: IAutoMovieConstraintValidation): string[] {
      return validation.success === true
        ? []
        : validation.errors.map(
            (violation: IAutoMovieConstraintViolation): string => violation.path,
          );
    }

    interface IShotCase {
      title: string;
      shot: IAutoMovieShot;
      path: string;
    }

    assert.equal(
      AutoMovieEngineProductionValidation.validateShotArtifact(
        shot({ lightMotions: [] }),
        scene(),
        new Set<string>(["walk"]),
      ).success,
      true,
      "dense empty performance and motion arrays remain valid",
    );
    assert.equal(
      AutoMovieEngineProductionValidation.validateShotArtifact(
        shot({
          lightMotions: [],
          events: [event()],
          cameraIntent: [intent()],
          coverage: [take()],
        }),
        scene(),
        null,
      ).success,
      true,
      "dense event, intent and coverage metadata remain valid",
    );
    const stagedScene: IAutoMovieScene = scene();
    const clearanceScene: IAutoMovieScene = {
      ...stagedScene,
      cameras: stagedScene.cameras.map(
        (camera: IAutoMovieCamera): IAutoMovieCamera =>
          camera.id === "cam"
            ? {
                ...camera,
                clearance: {
                  body: { center: { x: 0, y: 0, z: 0 }, radius: 0.1 },
                  parentRig: null,
                },
              }
            : camera,
      ),
    };
    assert.equal(
      AutoMovieEngineProductionValidation.validateShotArtifact(
        shot({
          lightMotions: [],
          cameraClearance: [
            {
              camera: "cam",
              sampleRate: 1,
              sampleTimes: [0, 1, 2],
              intervals: 2,
              status: "clear",
              findings: [],
            },
          ],
        }),
        clearanceScene,
        null,
      ).success,
      true,
      "dense endpoint-inclusive clearance metadata remain valid",
    );
    const cases: IShotCase[] = [
      {
        title: "a shot naming another scene",
        shot: shot({ scene: "other" }),
        path: "$input.scene",
      },
      {
        title: "a shot naming an absent camera",
        shot: shot({ camera: "absent" }),
        path: "$input.camera",
      },
      {
        title: "a non-positive duration",
        shot: shot({ duration: 0 }),
        path: "$input.duration",
      },
      {
        title: "a performance naming a node the scene does not stage",
        shot: shot({
          performances: [{ node: "ghost", motion: null, startOffset: 0 }],
        }),
        path: "$input.performances[0].node",
      },
      {
        title: "a performance starting after the shot ends",
        shot: shot({
          performances: [{ node: "hero", motion: null, startOffset: 9 }],
        }),
        path: "$input.performances[0].startOffset",
      },
      {
        title: "a performance naming a motion outside the resolved registry",
        shot: shot({
          performances: [{ node: "hero", motion: "sprint", startOffset: 0 }],
        }),
        path: "$input.performances[0].motion",
      },
      {
        title: "duplicate object motion clip ids",
        shot: shot({ objectMotions: [objectClip("twin"), objectClip("twin")] }),
        path: "$input.objectMotions",
      },
      {
        title: "an event timed outside the shot's own clock",
        shot: shot({ events: [event({ time: 9 })] }),
        path: "$input.events[0].time",
      },
      {
        title: "an event timed before the shot starts",
        shot: shot({ events: [event({ time: -1 })] }),
        path: "$input.events[0].time",
      },

      {
        title: "a camera intent starting after the shot ends",
        shot: shot({ cameraIntent: [intent({ start: 9 })] }),
        path: "$input.cameraIntent[0].start",
      },

      {
        title: "a non-positive camera focal length",
        shot: shot({ cameraIntent: [intent({ focalLength: 0 })] }),
        path: "$input.cameraIntent[0].focalLength",
      },
      {
        title: "a coverage take naming a camera the scene does not stage",
        shot: shot({ coverage: [take({ camera: "absent" })] }),
        path: "$input.coverage[0].camera",
      },
      {
        title: "a coverage take playing the shot's own live camera",
        shot: shot({ coverage: [take({ camera: "cam" })] }),
        path: "$input.coverage[0].camera",
      },
      {
        title: "the same coverage camera declared twice",
        shot: shot({ coverage: [take(), take()] }),
        path: "$input.coverage[1].camera",
      },
      {
        title: "a coverage take carrying an out-of-clock camera intent",
        shot: shot({
          coverage: [take({ cameraIntent: [intent({ start: 9 })] })],
        }),
        path: "$input.coverage[0].cameraIntent[0].start",
      },
      {
        title: "a light clip channel that does not address by pointer",
        shot: shot({
          lightMotions: [
            lightClip({
              channel: { kind: "node", node: "key", path: "translation" },
            }),
          ],
        }),
        path: "$input.lightMotions[0].tracks[0].channel.kind",
      },
      {
        title: "a light pointer that names no light property",
        shot: shot({
          lightMotions: [
            lightClip({
              channel: {
                kind: "pointer",
                pointer: "/lights/key",
                valueType: "scalar",
              },
            }),
          ],
        }),
        path: "$input.lightMotions[0].tracks[0].channel.pointer",
      },
      {
        title: "a light pointer whose value type is not what the property is",
        shot: shot({
          lightMotions: [
            lightClip({
              channel: {
                kind: "pointer",
                pointer: "/lights/key/intensity",
                valueType: "vec3",
              },
              values: [0, 0, 0, 1, 1, 1],
            }),
          ],
        }),
        path: "$input.lightMotions[0].tracks[0].channel.valueType",
      },
      {
        title: "a light pointer addressing a light the scene does not stage",
        shot: shot({
          lightMotions: [
            lightClip({
              channel: {
                kind: "pointer",
                pointer: "/lights/ghost/intensity",
                valueType: "scalar",
              },
            }),
          ],
        }),
        path: "$input.lightMotions[0].tracks[0].channel.pointer",
      },
      {
        title: "duplicate light motion clip ids",
        shot: shot({ lightMotions: [lightClip(), lightClip()] }),
        // Both clips carry `key-fade`; the second is where the duplicate is
        // located, and the list path is the prefix that binds either report.
        path: "$input.lightMotions",
      },
    ];
    assert.deepEqual(
      namedFacts(
        cases.map((entry: IShotCase): readonly [string, () => boolean] => [
          entry.title,
          (): boolean => {
            const reported: string[] = pathsOf(
              AutoMovieEngineProductionValidation.validateShotArtifact(
                entry.shot,
                scene(),
                new Set(["walk"]),
              ),
            );
            // A prefix, because a uniqueness violation locates the entry it
            // found second (`$input.objectMotions[1].id`) while the field
            // this case names is the list itself.
            return reported.some((reportedPath: string): boolean =>
              reportedPath.startsWith(entry.path),
            );
          },
        ]),
      ),
      Object.fromEntries(
        cases.map((entry: IShotCase): [string, true] => [entry.title, true]),
      ),
      "the shot validator reports the located violation for each field",
    );
  });
});

describe("AutoMovieEngineProductionValidation.validateFilmContinuity walks", (): void => {
  /** A looping travel clip whose root advances x = 2t over a 1 s cycle. */
  const walk: IAutoMovieMotion = {
    ...makeMotion(
      [
        keyframe(
          0,
          makePose([joint("leftLowerLeg", { flexion: 0 })], {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          }),
        ),
        keyframe(
          1,
          makePose([joint("leftLowerLeg", { flexion: 40 })], {
            translation: { x: 2, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          }),
        ),
      ],
      1,
      "repeat",
    ),
    id: "walk",
  };

  /**
   * A beat whose hero is staged at `stagedX` and walks for `duration` seconds. A
   * 0.5 s beat advances the hero one metre (x = 2t), so its END is `stagedX + 1`
   * and its OPENING is `stagedX`.
   */
  function beatProps(
    beat: string,
    stagedX: number,
    duration: number,
  ): Parameters<
    typeof AutoMovieEngineProductionValidation.validateFilmContinuity
  >[0]["beats"][number] {
    const scene: IAutoMovieScene = {
      id: "scene",
      name: null,
      nodes: [
        {
          id: "hero",
          model: "hero",
          transform: {
            ...IDENTITY_TRANSFORM,
            translation: { x: stagedX, y: 0, z: 0 },
          },
          motion: null,
          pose: null,
        },
      ],
      cameras: [],
      lights: [],
    };
    const shot: IAutoMovieShot = {
      id: `shot:${beat}`,
      name: null,
      scene: "scene",
      camera: "cam",
      cameraMotion: null,
      performances: [{ node: "hero", motion: "walk", startOffset: 0 }],
      objectMotions: [],
      duration,
    };
    return { beat, scene, shot, motions: [walk] };
  }

  test("film continuity traces duplicate performance data and still measures independent drift", (): void => {
    const first = beatProps("b1", 0, 0.5);
    const incoming = beatProps("b2", 0, 0.5);
    const added = { ...first.scene.nodes[0]!, id: "witness" };
    first.scene.nodes.push(added);
    incoming.scene.nodes.push(added);
    incoming.shot.performances.push(
      { node: "witness", motion: null, startOffset: 0 },
      { node: "witness", motion: "walk", startOffset: 0 },
    );

    const result = AutoMovieEngineProductionValidation.validateFilmContinuity({
      beats: [first, incoming],
    });

    assert.equal(result.success, false);
    assert.deepEqual(result.errors.map(({ kind, path, value }) => [kind, path, value]), [
      ["type", "$input.beats[1].shot.performances[2].node", "witness"],
    ]);
    assert.match(result.errors[0]!.reason, /first declared at props\.shot\.performances\[1\]\.node/);
    assert.deepEqual(result.warnings?.map(({ path }) => path), [
      "$input.beats[1].opening.actors[node=hero].transform.translation",
    ]);
  });

  /**
   * The whole-film continuity linter (#1172): walk the film in playback order and
   * compare each beat's opening against the previous beat's end. This audit reads
   * the supplied scenes as authored; it does not resume or restage them. A hero
   * staged back at the origin instead of where it walked to therefore produces an
   * advisory warning. Invalid tolerance remains an admission error.
   *
   * Scenarios:
   *
   * 1. An empty film and a single-beat film have no cut to lint and pass with no
   *    warnings (the pairwise loop never runs).
   * 2. Two beats where the second is staged where the first ended (x = 1) resume
   *    cleanly: no drift warning.
   * 3. Two beats where the second restarts at the origin drift one metre; the linter
   *    warns at that cut's opening translation path, keyed by beat index.
   * 4. A nonsensical tolerance is a range error that short-circuits before any
   *    snapshot is compared.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios distinguish no-cut films from resumed and one-metre-drift cuts and name the early invalid-tolerance check.
   * @evidence contracts/development/testing.md#behavioral-verification The test passes authored beat arrays through validateFilmContinuity and inspects warnings and paths. It varies only the next beat's starting position and supplies a separate invalid tolerance case.
   * @evidence contracts/development/testing.md#independent-expectations An empty or single-beat sequence has no adjacent pair. The fixture ends its first walk at x = 1, so a second beat staged at x = 1 resumes and one staged at x = 0 drifts by one metre at the next translation path.
   */
  test("the whole-film continuity linter (#1172): walk the film in playback order and compare each beat's opening against the previous beat's end", (): void => {
    assert.deepEqual(AutoMovieEngineProductionValidation.validateFilmContinuity({ beats: [] }), { success: true, value: null }, "an empty film passes");
    assert.deepEqual(AutoMovieEngineProductionValidation.validateFilmContinuity({
        beats: [beatProps("b1", 0, 0.5)],
      }), { success: true, value: null }, "a single-beat film has no cut");

    const resumed: ReturnType<
      typeof AutoMovieEngineProductionValidation.validateFilmContinuity
    > = AutoMovieEngineProductionValidation.validateFilmContinuity({
      beats: [beatProps("b1", 0, 0.5), beatProps("b2", 1, 0.5)],
    });
    assert.ok(validationHasNoWarnings("resumed film cut", resumed), "a resumed cut has no drift");

    const drifted: ReturnType<
      typeof AutoMovieEngineProductionValidation.validateFilmContinuity
    > = AutoMovieEngineProductionValidation.validateFilmContinuity({
      beats: [beatProps("b1", 0, 0.5), beatProps("b2", 0, 0.5)],
    });
    assert.ok(validationHasWarning(
        "film beat continuity drift",
        drifted,
        "physics",
        "$input.beats[1].opening.actors[node=hero].transform.translation",
      ), "a cut back to the origin warns, keyed by beat index");
  });
});

describe("AutoMovieEngineProductionValidation.validateSurfaceHeightRule", (): void => {
  /**
   * Admit the numerical inputs used by the world height reader.
   *
   * Scenarios:
   *
   * 1. Constant, signed plane and complete heightfield records pass.
   * 2. A zero lattice pitch reports its path.
   * 3. Too small, fractional and unsafe dimensions report the affected axis.
   * 4. A missing sample reports the count.
   * 5. A rounded-together axis reports the spacing which collapses its knots.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each field family and the exact level at which its refusal is reported.
   * @evidence contracts/development/testing.md#behavioral-verification Passes authored rules to the public Engine validator and compares the collected paths for all admitted and refused cases as one batch.
   * @evidence contracts/development/testing.md#independent-expectations A 2 by 2 grid needs four samples, 2.5 is not an integer, and adding a one-metre pitch at 2^54 metres rounds to the same coordinate. The expected field paths are authored alongside those inputs.
   */
  test("admit the numerical inputs used by the world height reader", (): void => {
    const lattice: IAutoMovieHeightRule.IHeightfield = {
      kind: "heightfield",
      originX: -2,
      originZ: 3,
      spacingX: 1,
      spacingZ: 2,
      columns: 2,
      rows: 2,
      samples: [-1, 0, 1, 2],
    };
    const cases: readonly [string, IAutoMovieHeightRule, readonly string[]][] = [
      ["constant", { kind: "constant", value: -1 }, []],
      ["plane", { kind: "plane", originHeight: 2, slopeX: 0, slopeZ: -1 }, []],
      ["heightfield", lattice, []],
      ["zero pitch", { ...lattice, spacingX: 0 }, ["spacingX"]],
      [
        "fractional columns",
        { ...lattice, columns: 2.5, samples: [0, 0, 0, 0, 0] },
        ["columns"],
      ],
      ["one row", { ...lattice, rows: 1 }, ["rows"]],
      [
        "unsafe row count",
        { ...lattice, rows: Number.MAX_SAFE_INTEGER + 1 },
        ["rows"],
      ],
      ["short sample list", { ...lattice, samples: [0, 0, 0] }, ["samples"]],
      ["coincident X knots", { ...lattice, originX: 2 ** 54 }, ["spacingX"]],
    ];
    const actual = cases.map(([name, rule]) => {
      const collector: AutoMovieEngineViolationCollector =
        new AutoMovieEngineViolationCollector();
      AutoMovieEngineProductionValidation.validateSurfaceHeightRule(
        rule,
        "$height",
        collector,
      );
      return [name, collector.items.map(({ path }) => path)];
    });
    const expected = cases.map(([name, , paths]) => [
      name,
      paths.map((path) => `$height.${path}`),
    ]);
    assert.deepEqual(actual, expected, "surface height admission paths");
  });
});

describe("AutoMovieEngineProductionValidation.validateScriptTree", (): void => {
  type Input = Parameters<typeof AutoMovieEngineProductionValidation.validateScriptTree>[0];

  /**
   * `validateScriptTree` admits a screenplay refinement tree joined one-to-one to
   * the flat beats, and names the node field that breaks it.
   *
   * Fixture: the five-kind tree (intent root, act1, scene1, grp, beats b1 and b2
   * claiming beat-1 and beat-2).
   *
   * Scenarios:
   *
   * 1. The tree, a lone intent root over no beats, and a 10 000-deep alternating
   *    group/scene chain (no recursion limit) validate.
   * 2. Type findings: grp's parent `ghost` at `[3].parent`; act1 under scene1 at
   *    `[1].parent`; b1 temporal to itself and b2 to `ghost` at `[4].temporal`
   *    and `[5].temporal`; b1 interacting with itself and `ghost` at
   *    `[4].interactsWith[0]` and `[1]`; b1 claiming `ghost` at
   *    `[4].payload.beat`; b2 claiming beat-1 again at `[5].payload.beat`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers screenplay tree admission, deep traversal and located parent, time, interaction and beat-ownership faults.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateScriptTree on typed nodes and flat beats, including an intent-only tree, 10,000 nested refinements and literal invalid references.
   * @evidence contracts/development/testing.md#independent-expectations The graph literals determine which parent and reference ids exist, which links self-reference and who claims each beat. Reclaiming beat-1 gives a duplicate owner. The constructed deep chain is acyclic and must validate.
   */
  test("validateScriptTree admits a screenplay refinement tree joined one-to-one to the flat beats, and names the node field that breaks it", (): void => {
    const fixture: Input = createScriptTreeFixture();
    function refused(
      label: string,
      result: IAutoMovieConstraintValidation,
      path: string,
    ): void {
      return assert.ok(result.success === false &&
          result.errors.some(
            (v: IAutoMovieConstraintViolation): boolean =>
              v.kind === "type" && v.path === `$input.tree${path}`,
          ), label);
    }
    function edit(
      changes: Record<
        string,
        (node: IAutoMovieScriptNode) => IAutoMovieScriptNode
      >,
    ): IAutoMovieConstraintValidation {
      return AutoMovieEngineProductionValidation.validateScriptTree({
        ...fixture,
        tree: fixture.tree.map(
          (node: IAutoMovieScriptNode): IAutoMovieScriptNode =>
            changes[node.id]?.(node) ?? node,
        ),
      });
    }
    const claim =
      (beat: string) =>
      (node: IAutoMovieScriptNode): IAutoMovieScriptNode =>
        node.kind === "beat"
          ? { ...node, payload: { ...node.payload, beat } }
          : node;

    // 1.
    assert.deepEqual(AutoMovieEngineProductionValidation.validateScriptTree(fixture).success, true, "five kinds");
    const root: IAutoMovieScriptNode = fixture.tree[0]!;
    const minimal: Input = { ...fixture, tree: [root], beats: [] };
    assert.deepEqual(AutoMovieEngineProductionValidation.validateScriptTree(minimal).success, true, "intent only");
    const deep: IAutoMovieScriptNode[] = [root];
    for (let i: number = 1; i < 10000; i++)
      deep.push(
        i % 2 === 1
          ? {
              id: `deep-${i}`,
              kind: "group",
              parent: i === 1 ? "root" : `deep-${i - 1}`,
              temporal: null,
              interactsWith: [],
              payload: { rationale: "Nested editorial group" },
            }
          : {
              id: `deep-${i}`,
              kind: "scene",
              parent: `deep-${i - 1}`,
              temporal: null,
              interactsWith: [],
              payload: {
                interiorExterior: "EXT",
                location: "location",
                timeOfDay: "day",
                description: null,
              },
            },
      );
    assert.deepEqual(AutoMovieEngineProductionValidation.validateScriptTree({ ...minimal, tree: deep })
        .success, true, "deep chain");

    // 2.
    refused(
      "dangling parent",
      edit({ grp: (n) => ({ ...n, parent: "ghost" }) }),
      "[3].parent",
    );
    refused(
      "act under scene",
      edit({ act1: (n) => ({ ...n, parent: "scene1" }) }),
      "[1].parent",
    );
    const temporal: IAutoMovieConstraintValidation = edit({
      b1: (n) => ({ ...n, temporal: "b1" }),
      b2: (n) => ({ ...n, temporal: "ghost" }),
    });
    refused("self temporal", temporal, "[4].temporal");
    refused("dangling temporal", temporal, "[5].temporal");
    const interacts: IAutoMovieConstraintValidation = edit({
      b1: (n) => ({ ...n, interactsWith: ["b1", "ghost"] }),
    });
    refused("self interaction", interacts, "[4].interactsWith[0]");
    refused("dangling interaction", interacts, "[4].interactsWith[1]");
    refused("unknown beat", edit({ b1: claim("ghost") }), "[4].payload.beat");
    refused("duplicate claim", edit({ b2: claim("beat-1") }), "[5].payload.beat");
  });
});

describe("AutoMovieEngineProductionValidation.validateSpace", (): void => {
  /**
   * `validateSpace` admits a walkable space before ground queries read it.
   *
   * Fixture: the flat floor plus ramp space (`validationSpaceFixtures`), one
   * surface replaced at a time.
   *
   * Scenarios:
   *
   * 1. The space passes; so do an L-shaped (concave) footprint and a square with an
   *    extra point on one edge.
   * 2. A second surface with the id `floor` is a type finding at `surfaces[1].id`; a
   *    two-point footprint and three collinear points are type findings at
   *    `.polygon`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers walkable concave and collinear-edge footprints, duplicate surfaces and invalid polygon cardinality or extent.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateSpace on the floor-and-ramp fixture and isolated footprint or identity edits.
   * @evidence contracts/development/testing.md#independent-expectations An L shape still has area and an extra vertex along a valid edge preserves the polygon. Two points or three collinear vertices enclose none. Reusing floor gives the known later id path.
   */
  test("validateSpace admits a walkable space before ground queries read it", (): void => {
    const { v, valid, withSurface }: ReturnType<typeof validationSpaceFixtures> =
      validationSpaceFixtures();

    // 1.
    assert.deepEqual(AutoMovieEngineProductionValidation.validateSpace({ space: valid }).success, true, "valid");
    assert.deepEqual(AutoMovieEngineProductionValidation.validateSpace({
        space: withSurface({
          polygon: [v(0, 0), v(4, 0), v(4, 2), v(2, 2), v(2, 4), v(0, 4)],
        }),
      }).success, true, "concave");
    assert.deepEqual(AutoMovieEngineProductionValidation.validateSpace({
        space: withSurface({
          polygon: [v(0, 0), v(2, 0), v(4, 0), v(4, 4), v(0, 4)],
        }),
      }).success, true, "edge point");

    // 2.
    assert.ok(hasViolation(
        AutoMovieEngineProductionValidation.validateSpace({
          space: withSurface({ id: "floor" }),
        }),
        "type",
        "surfaces[1].id",
      ), "duplicate id");
    for (const [label, polygon] of [
      ["two points", [v(0, 0), v(1, 0)]],
      ["collinear", [v(0, 0), v(1, 1), v(2, 2)]],
    ] satisfies [string, ReturnType<typeof v>[]][])
      assert.ok(hasViolation(
          AutoMovieEngineProductionValidation.validateSpace({ space: withSurface({ polygon }) }),
          "type",
          ".polygon",
        ), label);
  });
});
