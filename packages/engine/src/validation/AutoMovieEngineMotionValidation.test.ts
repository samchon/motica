import assert from "node:assert/strict";
import { throwsError } from "@automovie/config";
import type { AutoMovieInterpolation, AutoMovieViolationKind, IAutoMovieBeatEndActorState, IAutoMovieBeatEndState, IAutoMovieChannel, IAutoMovieClip, IAutoMovieConstraintViolation, IAutoMovieKeyframe, IAutoMovieMotion, IAutoMovieMountBinding, IAutoMovieNodeChannel, IAutoMovieTrack, IAutoMovieConstraintValidation, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { validationHasNoWarnings } from "../internal/test/archetypes/validationHasNoWarnings";
import { validationHasWarning } from "../internal/test/archetypes/validationHasWarning";
import { createValidMotion } from "../internal/test/engine/createValidMotion";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import { joint } from "../internal/test/engine/joint";
import { keyframe } from "../internal/test/engine/keyframe";
import { makeExpression } from "../internal/test/engine/makeExpression";
import { makePose } from "../internal/test/engine/makePose";
import { AutoMovieEngineSequence } from "../resolve/AutoMovieEngineSequence";
import { AutoMovieEngineMotionValidation } from "./AutoMovieEngineMotionValidation";

describe("AutoMovieEngineMotionValidation.validateClipArtifact strides", (): void => {
  /** A clip carrying one track, whose payload the caller states. */
  function clip(
    channel: IAutoMovieChannel,
    times: number[],
    values: number[],
    interpolation: AutoMovieInterpolation = "linear",
  ): IAutoMovieClip {
    return {
      id: "c",
      name: null,
      duration: 100,
      loop: "none",
      tracks: [{ channel, times, values, interpolation }],
    };
  }

  function NODE(path: IAutoMovieNodeChannel["path"]): IAutoMovieChannel {
    return {
      kind: "node",
      node: "n",
      path,
    };
  }

  function faultOn(value: IAutoMovieClip): IAutoMovieConstraintViolation {
    const violations: IAutoMovieConstraintViolation[] = [];
    AutoMovieEngineMotionValidation.validateClipArtifact(
      value,
      "$input.clip",
      violations,
    );
    const found: IAutoMovieConstraintViolation | undefined = violations.find(
      (item: IAutoMovieConstraintViolation): boolean =>
        item.path === "$input.clip.tracks[0].values",
    );
    if (found === undefined)
      throw new Error("the payload under test must be refused at `values`");
    return found;
  }

  /** Every fragment appears in the gate's message. */
  function says(value: IAutoMovieClip, fragments: string[]): boolean {
    const { expected }: IAutoMovieConstraintViolation = faultOn(value);
    return fragments.every((fragment: string): boolean =>
      expected.includes(fragment),
    );
  }

  /** The S-05 trajectory that could not converge: 67 keyframes, 195 values. */
  const S05_TIMES: number[] = Array.from(
    { length: 67 },
    (_: unknown, i: number): number => i,
  );

  const S05_VALUES: number[] = Array.from({ length: 195 }, (): number => 0);

  /**
   * The clip-shape faults state the arithmetic that would satisfy them.
   *
   * `clipTrackShape` named its numbers in every check but one. The stride check
   * said "values length must divide evenly by keyframe count" and stopped: no
   * keyframe count, no values length, no per-keyframe width, and a `return` that
   * put the sibling check which DOES name the width out of reach, so the author
   * most lost was told least (#1362). A benchmark agent hand-authoring a 67-frame
   * trajectory failed four consecutive `commitShot` calls against that message
   * and finally collapsed its curve to two keyframes, which is not the motion it
   * was authoring.
   *
   * The width now rides the stride fault itself rather than the check below it,
   * because the width arithmetic below is meaningless on a fractional stride: it
   * would report a computed width that is not a real one. The three faults that
   * judge a dense payload also stop echoing the whole `values` array back as the
   * violation's `value`, which spent hundreds of floats of the client's context
   * saying nothing the message did not.
   *
   * Numbers below are hand arithmetic on the stated payload, never read back from
   * the validator.
   *
   * Scenarios:
   *
   * 1. The reproduction: 195 values over 67 keyframe times on a `translation` track
   *    names 67, 195, the 3 values per keyframe, and the 201 that satisfies it,
   *    and reports the LENGTH as the violation's value rather than 195 floats.
   * 2. The sampler speaks the same arithmetic, since both sides read one contract:
   *    the throw for that payload carries the same four numbers.
   * 3. The negative twin for the width clause: a `weights` channel fixes no width (a
   *    morph vector is as wide as the model), so the fault states the counts and
   *    claims no per-keyframe number it cannot know.
   * 4. `cubicspline` triples the per-keyframe cost, so the same channel demands 9
   *    per keyframe and the fault says so.
   * 5. The non-triplet `cubicspline` stride states the division it failed.
   * 6. The width fault, reachable only on a WHOLE stride, states the total the
   *    payload must hold beside the width it got.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers clip width and stride diagnostics, including the sampler's matching refusal and an unfixed morph dimension.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateClipArtifact and prepareSampleClip with explicit channel payloads. It reads the diagnostic arithmetic and the recorded payload length.
   * @evidence contracts/development/testing.md#independent-expectations Sixty-seven translation keys require 201 values at width three or 603 at cubic width nine. A morph width depends on its target, so the stated input counts alone cannot imply a per-key width.
   */
  test("the clip-shape faults state the arithmetic that would satisfy them", (): void => {
    // 1. the reproduction, with every number the author needed.
    const uneven: IAutoMovieClip = clip(
      NODE("translation"),
      S05_TIMES,
      S05_VALUES,
    );
    assert.ok(says(uneven, [
        "keyframe count 67",
        "195 does not",
        "carries 3 per keyframe",
        "values must hold 201",
      ]), "the stride fault names the counts, the width, and the target length");
    assert.deepEqual(faultOn(uneven).value, 195, "the violation carries the length, not the 195 floats");

    // 2. one contract, two voices: the sampler throws the same arithmetic.
    assert.ok(throwsError(
        (): AutoMovieEngineSequence.ISampleClip =>
          AutoMovieEngineSequence.prepareSampleClip(uneven),
        ["keyframe count 67", "195 does not", "values must hold 201"],
      ), "the sampler's throw carries the same numbers");

    // 3. a channel that fixes no width claims none.
    const weights: IAutoMovieClip = clip(NODE("weights"), [0, 1], [0, 0, 1]);
    const weightsFault: IAutoMovieConstraintViolation = faultOn(weights);
    assert.deepEqual(namedFacts([
        [
          "weightsFaultExpectedIncludes",
          (): boolean => weightsFault.expected.includes("keyframe count 2"),
        ],
        [
          "weightsFaultExpectedIncludes2",
          (): boolean => weightsFault.expected.includes("3 does not"),
        ],
        [
          "weightsFaultExpectedIncludes3",
          (): boolean => !weightsFault.expected.includes("per keyframe"),
        ],
      ]), {
        weightsFaultExpectedIncludes: true,
        weightsFaultExpectedIncludes2: true,
        weightsFaultExpectedIncludes3: true,
      }, "a weights track states the counts and no invented width");

    // 4. cubicspline stores in-tangent / value / out-tangent per keyframe.
    assert.ok(says(clip(NODE("translation"), S05_TIMES, S05_VALUES, "cubicspline"), [
        "carries 9 per keyframe",
        "values must hold 603",
      ]), "a cubicspline track states the tripled per-keyframe cost");

    // 5. the non-triplet cubicspline stride states its division.
    assert.ok(says(clip(NODE("translation"), [0], [0, 1], "cubicspline"), [
        "divisible by 3",
        "2 values / 1 times gives 2",
      ]), "a whole but non-triplet cubicspline stride names the stride");

    // 6. the width fault, past a whole stride, states the total as well.
    assert.ok(says(clip(NODE("translation"), [0, 1], [0, 0, 1, 1]), [
        "value width must be 3, but was 2",
        "4 values / 2 times must be 6",
      ]), "the width fault names the total the payload must hold");
  });
});

describe("AutoMovieEngineMotionValidation.validateClipArtifact track shapes", (): void => {
  /**
   * The artifact gate and sampler share the track layout contract.
   *
   * Scenarios:
   *
   * 1. Dense scalar, vector, cubic, quaternion and morph tracks sample; incomplete
   *    track payloads fail at their field.
   * 2. Clip duration admission is stricter than sampling a zero-span key.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers shared clip layout admission, readable scalar, vector and quaternion forms and the zero-duration boundary.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the artifact validator and sampler on literal tracks, checking the offending field and the sampled or refused result.
   * @evidence contracts/development/testing.md#independent-expectations Each track type has a known number of values per key, and cubic keys supply three such vectors. An incomplete payload cannot state the sample. A zero-time key can be read without creating an admitted duration.
   */
  test("the artifact gate and sampler share the track layout contract", (): void => {
    const channel: IAutoMovieTrack["channel"] = {
      kind: "node",
      node: "n",
      path: "translation",
    };
    const base: IAutoMovieTrack = {
      channel,
      times: [0, 1],
      values: [0, 0, 0, 1, 1, 1],
      interpolation: "linear",
    };
    function clip(
      patch: Partial<IAutoMovieTrack> = {},
      envelope: Partial<IAutoMovieClip> = {},
    ): IAutoMovieClip {
      return {
        id: "clip",
        name: null,
        duration: 1,
        loop: "none",
        tracks: [{ ...base, ...patch }],
        ...envelope,
      };
    }
    function issues(value: IAutoMovieClip): IAutoMovieConstraintViolation[] {
      const errors: IAutoMovieConstraintViolation[] = [];
      AutoMovieEngineMotionValidation.validateClipArtifact(
        value,
        "$input.clip",
        errors,
      );
      return errors;
    }
    const cases: Array<[Partial<IAutoMovieTrack>, string]> = [
      [{ times: [] }, "times"],
      [{ values: [] }, "values"],
      [{ values: [1, 2] }, "values"],
      [{ interpolation: "cubicspline", values: [0, 1, 2, 3] }, "values"],
      [{ times: [-1, 1] }, "times[0]"],
      [{ times: [0, 2] }, "times[1]"],
      [{ times: [0, 0] }, "times[1]"],
    ];
    for (const [mutation, field] of cases) {
      const value: IAutoMovieClip = clip(mutation);
      assert.ok(issues(value).some((i) => i.path === "$input.clip.tracks[0]." + field), "gate locates " + field);
      assert.ok(throwsError(() => AutoMovieEngineSequence.prepareSampleClip(value)), "sampler refuses " + field);
    }
    for (const data of [
      clip(),
      clip({ times: [0], values: [1, 2, 3] }),
      clip({
        channel: { ...channel, path: "rotation" },
        values: [0, 0, 0, 1, 0, 0, 0, 1],
      }),
      clip({ channel: { ...channel, path: "weights" }, values: [0, 1, 1, 0] }),
      clip({}, { loop: "repeat" }),
    ])
      assert.ok(issues(data).length === 0 &&
          AutoMovieEngineSequence.prepareSampleClip(data).sample(0.5).length === 1, "valid payload is admitted and sampled");
    const zero: IAutoMovieClip = clip(
      { times: [0], values: [0, 0, 0] },
      { duration: 0 },
    );
    assert.ok(issues(zero).some((i) => i.path === "$input.clip.duration") &&
        AutoMovieEngineSequence.prepareSampleClip(zero).sample(0.5).length === 1, "zero span is readable before artifact admission");
  });
});

describe("AutoMovieEngineMotionValidation.validateContinuity", (): void => {
  /**
   * `validateContinuity` compares a beat's opening state with the previous beat's
   * end state; drift is advisory (a cut may intend a jump), only a nonsensical
   * tolerance is an error.
   *
   * Fixture: one-actor end states, the actor at x along the floor facing +z,
   * mounted on the horse's spine where stated.
   *
   * Scenarios:
   *
   * 1. The same position, facing and mount passes with no warning at all.
   * 2. A 1 m drift warns at `...[node=hero].transform.translation`; facing +x
   *    instead of +z at `...facing`; a dropped mount, another parent and another
   *    bone each at `...[node=rider].mount`; an actor missing from the opening at
   *    `$input.opening.actors`.
   * 3. A 3 m drift under tolerance 5 passes quietly.
   * 4. Position tolerance -1 and facing tolerance 400 degrees are range findings at
   *    their option paths.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers advisory position, facing, mount and membership drift, along with explicit tolerances and invalid options.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateContinuity on typed adjacent actor records with held or changed position, facing and mount. It tests the warning paths separately from invalid limits.
   * @evidence contracts/development/testing.md#independent-expectations The authored positions differ by known floor distances and +X differs from +Z. Matching mount requires the same parent and bone. A three-metre shift is within the explicit five-metre limit.
   */
  test("validateContinuity compares a beat's opening state with the previous beat's end state; drift is advisory (a cut may intend a jump), only a nonsensical tolerance is an error", (): void => {
    const forward: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    const saddle: IAutoMovieMountBinding = { parent: "horse", bone: "spine" };
    function actor(
      node: string,
      x: number = 0,
      facing: IAutoMovieVector3 = forward,
      mount: IAutoMovieMountBinding | null = null,
    ): IAutoMovieBeatEndActorState {
      return {
        node,
        transform: { ...IDENTITY_TRANSFORM, translation: { x, y: 0, z: 0 } },
        facing,
        pose: null,
        motion: null,
        time: 0,
        gaitPhase: null,
        rootVelocity: null,
        footPlants: null,
        mount,
      };
    }
    function state(a: IAutoMovieBeatEndActorState): IAutoMovieBeatEndState {
      return {
        beat: "b",
        shot: "shot:b",
        actors: [a],
      };
    }
    function compare(
      previous: IAutoMovieBeatEndActorState,
      opening: IAutoMovieBeatEndActorState,
      options: { positionTolerance?: number; facingToleranceDeg?: number } = {},
    ): IAutoMovieConstraintValidation {
      return AutoMovieEngineMotionValidation.validateContinuity({
        previous: state(previous),
        opening: state(opening),
        ...options,
      });
    }

    // 1.
    assert.deepEqual(compare(
        actor("rider", 2, forward, saddle),
        actor("rider", 2, forward, saddle),
      ), { success: true, value: null }, "clean");

    // 2.
    const base: string = "$input.opening.actors";
    for (const [label, result, path] of [
      [
        "drift",
        compare(actor("hero", 0), actor("hero", 1)),
        `${base}[node=hero].transform.translation`,
      ],
      [
        "facing",
        compare(actor("hero"), actor("hero", 0, { x: 1, y: 0, z: 0 })),
        `${base}[node=hero].facing`,
      ],
      [
        "dropped",
        compare(actor("rider", 0, forward, saddle), actor("rider")),
        `${base}[node=rider].mount`,
      ],
      [
        "reparented",
        compare(
          actor("rider", 0, forward, saddle),
          actor("rider", 0, forward, { parent: "cart", bone: "spine" }),
        ),
        `${base}[node=rider].mount`,
      ],
      [
        "rebound",
        compare(
          actor("rider", 0, forward, saddle),
          actor("rider", 0, forward, { parent: "horse", bone: "hips" }),
        ),
        `${base}[node=rider].mount`,
      ],
      ["missing", compare(actor("hero"), actor("extra")), base],
    ] satisfies [string, IAutoMovieConstraintValidation, string][])
      assert.ok(validationHasWarning(label, result, "physics", path), label);

    // 3.
    assert.ok(validationHasNoWarnings(
        "tolerant",
        compare(actor("hero", 0), actor("hero", 3), { positionTolerance: 5 }),
      ), "tolerant");

    // 4.
    assert.ok(hasViolation(
        compare(actor("hero", 0), actor("hero", 9), { positionTolerance: -1 }),
        "range",
        "$input.positionTolerance",
      ), "negative position tolerance");
    assert.ok(hasViolation(
        compare(actor("hero"), actor("hero"), { facingToleranceDeg: 400 }),
        "range",
        "$input.facingToleranceDeg",
      ), "facing tolerance 400");
  });
});

describe("AutoMovieEngineMotionValidation.validateMotion", (): void => {
  /**
   * `validateMotion` admits a clip on its rig and names the clock, easing,
   * identity or key content that fails.
   *
   * Fixture: the valid two-key elbow clip on the standard skeleton.
   *
   * Scenarios:
   *
   * 1. Clock: keys at 0 and 1 of a 1 s clip pass; no key and one key fail at
   *    `$input.keyframes`, duration 0 at `$input.duration`, a key at 2 at
   *    `[1].time`, a repeated 0.5 at `[2].time` (temporal).
   * 2. Easing: linear with Bezier controls, and cubic without them, are type
   *    findings at `.bezier`; cubic X -1 or 2 (either X control) a range finding;
   *    X in [0, 1] with Y -2 and 3 passes.
   * 3. Identity: repeat and no repetition pass; another rig is a type finding at
   *    `$input.skeleton`.
   * 4. Keys: another pose rig (type, `[0].pose.skeleton`), elbow flexion 175 (rom,
   *    `[1].pose`), jaw weight 1.5 (range, `[1].expression`) and a shoulder
   *    turning 170 degrees in 0.1 s (temporal, `.pose`) fail; a joint first
   *    introduced by the second key passes.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers clip clock limits, easing metadata, loop acceptance, pose or expression faults and new-joint behavior.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateMotion on a named two-key elbow clip with one authored clock, identity, easing, joint or expression variation per case.
   * @evidence contracts/development/testing.md#independent-expectations Times zero and one bound the valid clock and repeated or late keys are explicit. Bezier X stays in [0, 1] while Y may overshoot. Elbow ROM and the 170-degree turn over 0.1 seconds expose separate pose decisions.
   */
  test("validateMotion admits a clip on its rig and names the clock, easing, identity or key content that fails", (): void => {
    const motion: IAutoMovieMotion = createValidMotion();
    const skeleton = createSkeleton();
    function validate(change: Partial<IAutoMovieMotion>): IAutoMovieConstraintValidation {
      return AutoMovieEngineMotionValidation.validateMotion({
        skeleton,
        motion: { ...motion, ...change },
      });
    }
    function refused(
      label: string,
      change: Partial<IAutoMovieMotion>,
      kind: AutoMovieViolationKind,
      path: string,
    ): void {
      const result: IAutoMovieConstraintValidation = validate(change);
      assert.ok(!result.success && hasViolation(result, kind, path), label);
    }
    function clock(duration: number, times: number[]): Partial<IAutoMovieMotion> {
      return {
        duration,
        keyframes: times.map((time: number) => keyframe(time, makePose([]))),
      };
    }
    function eased(
      patch: Partial<IAutoMovieKeyframe>,
    ): Partial<IAutoMovieMotion> {
      return {
        keyframes: [{ ...motion.keyframes[0]!, ...patch }, motion.keyframes[1]!],
      };
    }

    // 1.
    assert.deepEqual(validate(clock(1, [0, 1])).success, true, "endpoints");
    for (const [duration, times, path] of [
      [1, [], "$input.keyframes"],
      [1, [0], "$input.keyframes"],
      [0, [0, 1], "$input.duration"],
      [1, [0, 2], "$input.keyframes[1].time"],
      [1, [0, 0.5, 0.5], "$input.keyframes[2].time"],
    ] satisfies [number, number[], string][])
      refused(
        `clock ${duration}/${times}`,
        clock(duration, times),
        "temporal",
        path,
      );

    // 2.
    refused(
      "linear controls",
      eased({ easing: "linear", bezier: [0, 0, 1, 1] }),
      "type",
      ".bezier",
    );
    refused(
      "cubic without controls",
      eased({ easing: "cubicBezier", bezier: null }),
      "type",
      ".bezier",
    );
    for (const index of [0, 2])
      for (const outside of [-1, 2]) {
        const bezier: [number, number, number, number] = [0, 0, 1, 1];
        bezier[index] = outside;
        refused(
          `x ${index} = ${outside}`,
          eased({ easing: "cubicBezier", bezier }),
          "range",
          ".bezier",
        );
      }
    assert.deepEqual(validate(eased({ easing: "cubicBezier", bezier: [0, -2, 1, 3] })).success, true, "y overshoot");

    // 3.
    for (const loop of ["repeat", "none"] as const)
      assert.deepEqual(validate({ loop }).success, true, `loop ${loop}`);
    refused(
      "other rig",
      { skeleton: skeleton.id + "-other" },
      "type",
      "$input.skeleton",
    );

    // 4.
    const origin: IAutoMovieKeyframe = keyframe(
      0,
      makePose([joint("leftLowerArm", { flexion: 0 })]),
    );
    for (const [keyframes, kind, path] of [
      [
        [
          { ...origin, pose: { ...origin.pose, skeleton: "other" } },
          motion.keyframes[1]!,
        ],
        "type",
        "$input.keyframes[0].pose.skeleton",
      ],
      [
        [
          origin,
          keyframe(1, makePose([joint("leftLowerArm", { flexion: 175 })])),
        ],
        "rom",
        "keyframes[1].pose",
      ],
      [
        [
          origin,
          keyframe(
            1,
            origin.pose,
            "linear",
            makeExpression("happy", 0.5, [{ channel: "jawOpen", weight: 1.5 }]),
          ),
        ],
        "range",
        "keyframes[1].expression",
      ],
      [
        [
          keyframe(0, makePose([joint("leftUpperArm", { flexion: 0 })])),
          keyframe(0.1, makePose([joint("leftUpperArm", { flexion: 170 })])),
        ],
        "temporal",
        ".pose",
      ],
    ] satisfies [IAutoMovieKeyframe[], AutoMovieViolationKind, string][])
      assert.ok(hasViolation(validate({ keyframes }), kind, path), path);
    assert.deepEqual(validate({
        keyframes: [
          origin,
          keyframe(
            1,
            makePose([
              joint("leftLowerArm", { flexion: 30 }),
              joint("leftUpperArm", { flexion: 20 }),
            ]),
          ),
        ],
      }).success, true, "new joint");
  });
});
