import { nclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieHumanoidBone,
  type AutoMovieMotionSampleSide,
  type IAutoMovieInertializeOffset,
  IAutoMovieJointPose,
  type IAutoMovieKeyframe,
  type IAutoMovieMotion,
  type IAutoMovieMotionInterval,
  IAutoMoviePose,
  type IAutoMoviePoseState,
  type IAutoMoviePoseVelocity,
  type IAutoMovieQuaternion,
  type IAutoMovieSuperposeMinimumJerk,
  IAutoMovieTransform,
  type IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionSampling as Sampling,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineMotionTrajectory,
} from "../index";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { bolloOffset } from "../internal/test/engine/bolloOffset";
import { joint } from "../internal/test/engine/joint";
import { makePose } from "../internal/test/engine/makePose";

const repeat: Sampling.IPlaybackTime = {
  source: { start: 0, end: 2 },
  placement: { offset: 10, scale: 2 },
  parent: { start: 10, end: 18 },
  loop: "repeat",
};

describe("AutoMovieEngineMotionSampling.preparePlaybackTime", () => {
  test("assigns one-sided times and rates at repeat seams and window boundaries", () => {
    const bind = playback(repeat);
    checkPlayback(bind, [
      ["after", 14, 0, "after", 0.5],
      ["before", 14, 2, "before", 0.5],
      ["both", 14, 0, "after", undefined],
      ["both", 13, 1.5, "both", 0.5],
      ["before", 18, 2, "before", 0.5],
      ["after", 18, 2, "before", 0],
      ["both", 18, 2, "before", undefined],
      ["before", 10, 0, "after", 0],
      ["after", 10, 0, "after", 0.5],
      ["both", 10, 0, "after", undefined],
      ["before", Infinity, 2, "before", 0],
      ["after", -Infinity, 0, "after", 0],
    ]);
  });

  test("reflects mirror and negative-placement rates and sides", () => {
    checkPlayback(playback({ ...repeat, loop: "mirror" }), [
      ["after", 14, 2, "before", -0.5],
      ["before", 14, 2, "before", 0.5],
      ["both", 14, 2, "before", undefined],
      ["after", 15, 1.5, "before", -0.5],
    ]);
    checkPlayback(playback({ ...repeat, placement: { offset: 14, scale: -2 } }), [
      ["before", 14, 0, "after", -0.5],
      ["after", 14, 2, "before", -0.5],
      ["both", 14, 2, "before", undefined],
    ]);
  });

  test("folds negative local time and holds truncated and unlooped spans", () => {
    checkPlayback(playback({ ...repeat, parent: { start: 6, end: 17 } }), [
      ["both", 7, 0.5, "both", 0.5],
      ["both", 17, 1.5, "before", undefined],
      ["after", 18, 1.5, "before", 0],
    ]);
    checkPlayback(
      playback({ ...repeat, loop: "none", parent: { start: 8, end: 18 } }),
      [
        ["both", 9, 0, "after", 0],
        ["before", 10, 0, "after", 0],
        ["after", 10, 0, "after", 0.5],
        ["before", 14, 2, "before", 0.5],
        ["after", 14, 2, "before", 0],
        ["both", 14, 2, "before", undefined],
        ["both", 15, 2, "before", 0],
      ],
    );
  });

  test("holds point windows on the selected side and point sources on both sides", () => {
    const point: Sampling.IPlaybackTime = { ...repeat, parent: { start: 14, end: 14 } };
    checkPlayback(playback(point), [
      ["before", 13, 0, "after", 0],
      ["both", 14, 0, "after", 0],
      ["after", 15, 0, "after", 0],
    ]);
    checkPlayback(playback({ ...point, pointSide: "before" }), [
      ["after", 15, 2, "before", 0],
    ]);
    checkPlayback(playback({ ...point, loop: "mirror" }), [
      ["both", 14, 2, "before", 0],
    ]);
    checkPlayback(playback({ ...repeat, source: { start: 2, end: 2 }, loop: "none" }), [
      ["both", 14, 2, "both", 0],
      ["after", 20, 2, "both", 0],
    ]);
  });

  test("distinguishes adjacent seconds at a fractional seam and supports huge clocks", () => {
    checkPlayback(playback({
      source: { start: 0.15, end: 0.4 },
      placement: { offset: 0.1, scale: 0.2 },
      parent: { start: 0.13, end: 0.18000000000000002 },
      loop: "repeat",
    }), [
      ["both", 0.18000000000000002, 0.4, "before", undefined],
      ["both", 0.18, 0.4, "both", 5],
    ]);
    checkPlayback(playback({
      source: { start: -1e308, end: 1e308 },
      placement: { offset: 0, scale: 0.5 },
      parent: { start: -5e307, end: 5e307 },
      loop: "repeat",
    }), [
      ["both", 0, 0, "both", 2],
      ["both", 5e307, 1e308, "before", undefined],
    ]);
  });

  test("captures endpoints once for out-of-order reads", () => {
    let reads = 0;
    const source: IAutoMovieMotionInterval = {
      get start(): number { ++reads; return 0; },
      get end(): number { ++reads; return 2; },
    };
    const bind = playback({ ...repeat, source });
    assert.equal(reads, 2);
    checkPlayback(bind, [
      ["after", 16, 1, "after", 0.5],
      ["before", 14, 2, "before", 0.5],
      ["after", 16, 1, "after", 0.5],
    ]);
    assert.equal(reads, 2);
  });

  test("refuses reversed windows, zero scale and unresolvable repeats", () => {
    for (const [input, type] of [
      [{ ...repeat, parent: { start: 18, end: 10 } }, "interval"],
      [{ ...repeat, placement: { offset: 10, scale: 0 } }, "scale"],
      [{ ...repeat, source: { start: 0, end: 0 } }, "loop"],
      [{
        ...repeat,
        source: { start: 0, end: 1 },
        placement: { offset: 2 ** 53, scale: 1 },
      }, "loop"],
    ] as const) {
      const result = Sampling.preparePlaybackTime(input);
      assert.ok(!result.success);
      assert.deepEqual(result.errors.map(({ cause }) => cause), [type]);
    }
  });

  test("reports independent source, window and placement findings together", () => {
    const result = Sampling.preparePlaybackTime({
      ...repeat,
      source: { start: 2, end: 1 },
      parent: { start: 4, end: 3 },
      placement: { offset: Infinity, scale: 0 },
    });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ path }) => path), [
      "$input.source.end", "$input.parent.end", "$input.placement.scale", "$input.placement.offset",
    ]);
  });
});

describe("AutoMovieEngineMotionSampling", () => {
  test("includes the opening and excludes the end of a nonempty window", () => {
    const contains = Sampling.prepareContains(repeat.parent);
    assert.equal(contains(10), true);
    assert.equal(contains(18), false);
    assert.equal(Sampling.prepareContains({ start: 14, end: 14 })(14), false);
  });

  test("scales the inner placement offset even for a collapsed placement", () => {
    assert.deepEqual(
      Sampling.composeTimePlacement({ offset: 5, scale: -2 }, { offset: 3, scale: 0 }),
      { offset: -1, scale: -0 },
    );
  });

  test("repeats native pose keys at exact seams and at negative seconds", () => {
    const motion: IAutoMovieMotion = {
      id: "slide",
      skeleton: "root",
      loop: "repeat",
      duration: 2,
      keyframes: [0, 2].map((time): IAutoMovieKeyframe => ({
        time,
        easing: "linear",
        bezier: null,
        expression: null,
        pose: {
          skeleton: "root",
          joints: [],
          root: {
            translation: { x: time, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
        },
      })),
    };
    const read = Sampling.prepareSampleMotion(motion);
    for (const [second, x] of [[3, 1], [2, 0], [1.5, 1.5], [-0.5, 1.5]] as const)
      assert.equal(read(second).pose.root?.translation.x, x);
  });

  test("includes both window endpoints and coalesces rounded instants", () => {
    const sample = Sampling.prepareWindowSampleTimes;
    assert.deepEqual(sample(2, 3, 2), [2, 2.5, 3]);
    assert.deepEqual(sample(0, 1.25, 2), [0, 0.5, 1, 1.25]);
    assert.deepEqual(sample(0, 0, 24), [0]);
    const anchor = 2 ** 53;
    assert.deepEqual(sample(anchor, anchor + 2, 4), [anchor, anchor + 2]);
    const limit = 2 ** 1023;
    const edge = 1.5 * limit;
    assert.deepEqual(
      sample(-edge, edge, 2 ** -1022),
      [
        -edge, -limit, -limit / 2, 0, limit / 2, limit, edge,
      ],
    );
  });

  test("refuses backward windows and zero rates for nonempty windows", () => {
    assert.throws(
      () => Sampling.prepareWindowSampleTimes(3, 2, 24),
      RangeError,
    );
    assert.throws(() => Sampling.prepareWindowSampleTimes(2, 3, 0), RangeError);
  });

  test("reads built-in easings and switches step only at the last instant", () => {
    for (const [easing, ratio, expected] of [
      ["linear", -2, 0],
      ["linear", 0.5, 0.5],
      ["linear", 2, 1],
      ["easeIn", 0.5, 0.25],
      ["easeOut", 0.5, 0.75],
      ["easeInOut", 0.25, 0.125],
      ["easeInOut", 0.75, 0.875],
      ["step", 0.99, 0],
      ["step", 1, 1],
      ["cubicBezier", 0.25, 0.25],
    ] as const)
      assert.equal(Sampling.prepareEase(easing)(ratio), expected);
  });

  test("inverts the cubic Bezier time including at a stationary abscissa", () => {
    const read = Sampling.prepareCubicBezierEasing([0, 0, 1, 0]);
    assert.equal(read(0), 0);
    assert.equal(read(2), 1);
    assert.ok(Math.abs(read(0.5) - 1 / 8) <= 1e-6);
    // The mirrored ordinates read the complement at the same abscissa.
    assert.ok(
      Math.abs(Sampling.prepareCubicBezierEasing([0, 1, 1, 1])(0.5) - 7 / 8) <= 1e-6,
    );
    const flatTime = Sampling.prepareCubicBezierEasing([1, 0, 0, 1]);
    // Parameter 3/4 gives time 9/16 and output 27/32.
    assert.ok(Math.abs(flatTime(9 / 16) - 27 / 32) <= 1e-3);
  });
});

type Side = AutoMovieMotionSampleSide;

function playback(input: Sampling.IPlaybackTime): Sampling.IBindPlaybackSide {
  const result = Sampling.preparePlaybackTime(input);
  assert.ok(result.success && result.value !== null);
  return result.value;
}

function checkPlayback(
  bind: Sampling.IBindPlaybackSide,
  cases: readonly (readonly [Side, number, number, Side, number | undefined])[],
): void {
  const readers = { before: bind("before"), after: bind("after"), both: bind("both") };
  for (const [side, second, time, sourceSide, rate] of cases) {
    const result = readers[side](second);
    assert.equal(
      result.side,
      sourceSide,
      `source side at ${second} from ${side}`,
    );
    assert.ok(
      Math.abs(result.time - time) <= 1e-12,
      `source time at ${second} from ${side}`,
    );
    assert.equal(result.rate, rate, `source rate at ${second} from ${side}`);
  }
}

function rootAt(x: number): IAutoMovieTransform {
  return {
    translation: { x, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
}

function axis(
  pose: IAutoMoviePose,
  bone: AutoMovieHumanoidBone,
  which: "flexion" | "abduction" | "twist",
): number | null {
  return pose.joints.find(
    (j: IAutoMovieJointPose): boolean => j.bone === bone,
  )![which];
}

function flexionOf(
  pose: ReturnType<typeof makePose>,
  bone: Parameters<typeof joint>[0],
): number {
  return pose.joints.find((j: IAutoMovieJointPose): boolean => j.bone === bone)!
    .flexion!;
}

describe("AutoMovieEngineMotionSampling.prepareInertialRotation", (): void => {
  /**
   * Carry a cut's angular offset across a second axis of motion.
   *
   * Scenarios:
   *
   * 1. At and before the cut, the carried X rotation composes before the live
   *    target's Z rotation. Partway through, the two axes carry different
   *    amounts of the position and rate offsets.
   * 2. Repeated and reverse reads give the same result. The decay ends at the
   *    live target's own rotation, keeping its quaternion sign.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the noncommuting carried and live rotations, the cut and decay boundaries, and order-independent reads.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares one public angular continuation from typed rotations and samples it repeatedly, including before the cut and at the end.
   * @evidence contracts/development/testing.md#independent-expectations Derives the two half-decay components from the quintic and composes their exponential with the live Z rotation component by component, preserving its sign.
   */
  test("carry a cut's angular offset across a second axis of motion", (): void => {
    const duration: number = 0.3;
    const step: number = 0.1;
    const start: number = Math.PI / 5;
    const rate: number = (Math.PI / 6) / step;
    const cut: IAutoMovieQuaternion = {
      x: Math.sin(start / 2),
      y: 0,
      z: 0,
      w: Math.cos(start / 2),
    };
    const next: IAutoMovieQuaternion = {
      x: 0,
      y: Math.sin((-rate * step) / 2),
      z: 0,
      w: Math.cos((-rate * step) / 2),
    };
    const target: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const live: IAutoMovieQuaternion = {
      x: 0,
      y: 0,
      z: -Math.sin(Math.PI / 8),
      w: -Math.cos(Math.PI / 8),
    };
    const read: (t: number, q: IAutoMovieQuaternion) => IAutoMovieQuaternion =
      AutoMovieEngineMotionSampling.prepareInertialRotation(
        [cut, cut],
        [target, next],
        step,
        duration,
        true,
      );
    const half: number = duration / 2;
    const halfX: number = (3 * start) / 16;
    const halfY: number = (rate * duration) / 32;
    for (const [time, x, y] of [
      [0, start, 0],
      [half, halfX, halfY],
      [duration, 0, 0],
      [-1, start, 0],
      [half, halfX, halfY],
    ] as const) {
      const angle: number = Math.hypot(x, y);
      const sine: number = angle === 0 ? 0 : Math.sin(angle / 2) / angle;
      const w: number = Math.cos(angle / 2);
      const actual: IAutoMovieQuaternion = read(time, live);
      assert.ok(
        nclose(actual.x, sine * (x * live.w + y * live.z), 1e-12) &&
          nclose(actual.y, sine * (y * live.w - x * live.z), 1e-12) &&
          nclose(actual.z, w * live.z, 1e-12) &&
          nclose(actual.w, w * live.w, 1e-12),
        `the carried rotation at ${time} s acts before the live target`,
      );
    }
  });
});

describe("AutoMovieEngineMotionSampling.prepareBlendPoses", (): void => {
  /**
   * Observe per-axis weighted means, sparse null semantics, joint
   * population/order and root selection in blendPoses. These authored scalar
   * fixtures do not establish equivalence to every historical mergePoses case or
   * byte serialization.
   *
   * Scenarios:
   *
   * 1. A single layer at weight 1 reproduces its own axes exactly; unset axes stay
   *    null.
   * 2. Two equal-weight layers on the same axis average; a 3:1 weighting biases
   *    toward the heavier layer.
   * 3. A null axis in one layer does not dilute the other: each axis is the weighted
   *    mean of only the layers that set it, and an axis no layer sets is null.
   * 4. Disjoint layers combine their joints (order = first appearance) and the root
   *    comes from the rooted layer at the checked X value.
   * 5. An `ownsRoot` layer's root wins even when a later layer is also rooted.
   * 6. With no owning layer the root is the last non-null one (a null-root first
   *    layer does not clear it).
   * 7. An empty layer list is rejected.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls blending for identity, equal/biased means, disjoint axes/joints and root-authority twins, then observes scalar/null results, first bone/count/skeleton and root X; an empty list must refuse.
   * @evidence contracts/development/testing.md#independent-expectations Authored 20/60 values average to 40 or (3*20+60)/4=30, while per-axis missing values must not dilute 20/40. Literal root X values 5/2/7, first bone and skeleton identity are independent expectations; existing tolerances remain and full root object identity is not asserted.
   * @evidence contracts/development/common.md#meaningful-documentation Lists the 7 numbered scenarios it runs, each sentence naming the input and the behavior it pins (first: A single layer at weight 1 reproduces its own axes exactly; unset axes stay).
   */
  test("observe per-axis weighted means, sparse null semantics, joint population/order and root selection in blendPoses", (): void => {
    const blend = AutoMovieEngineMotionSampling.prepareBlendPoses();
    // 1. identity at weight 1
    const identity: IAutoMoviePose = blend([
      {
        pose: makePose([joint("leftUpperArm", { flexion: 30, abduction: 45 })]),
        weight: 1,
      },
    ]);
    assert.ok(
      nclose(axis(identity, "leftUpperArm", "flexion")!, 30),
      "flexion reproduced",
    );
    assert.ok(
      nclose(axis(identity, "leftUpperArm", "abduction")!, 45),
      "abduction reproduced",
    );
    assert.equal(
      axis(identity, "leftUpperArm", "twist"),
      null,
      "unset twist stays null",
    );

    // 2. equal average, then a weighted (3:1) mean
    const mean: IAutoMoviePose = blend([
      { pose: makePose([joint("leftUpperArm", { flexion: 20 })]), weight: 1 },
      { pose: makePose([joint("leftUpperArm", { flexion: 60 })]), weight: 1 },
    ]);
    assert.ok(
      nclose(axis(mean, "leftUpperArm", "flexion")!, 40),
      "50/50 averages to 40",
    );
    const biased: IAutoMoviePose = blend([
      { pose: makePose([joint("leftUpperArm", { flexion: 20 })]), weight: 3 },
      { pose: makePose([joint("leftUpperArm", { flexion: 60 })]), weight: 1 },
    ]);
    assert.ok(
      nclose(axis(biased, "leftUpperArm", "flexion")!, 30),
      "3:1 weighting biases to 30",
    );

    // 3. a null axis does not dilute the other
    const noDilute: IAutoMoviePose = blend([
      { pose: makePose([joint("leftUpperArm", { flexion: 20 })]), weight: 1 },
      { pose: makePose([joint("leftUpperArm", { abduction: 40 })]), weight: 1 },
    ]);
    assert.ok(
      nclose(axis(noDilute, "leftUpperArm", "flexion")!, 20),
      "flexion from the only layer that set it",
    );
    assert.ok(
      nclose(axis(noDilute, "leftUpperArm", "abduction")!, 40),
      "abduction from the only layer that set it",
    );
    assert.equal(
      axis(noDilute, "leftUpperArm", "twist"),
      null,
      "twist set by nobody is null",
    );

    // 4. disjoint union + root from the rooted layer
    const disjoint: IAutoMoviePose = blend([
      {
        pose: makePose([joint("leftUpperLeg", { flexion: 20 })], rootAt(5)),
        weight: 1,
      },
      { pose: makePose([joint("leftUpperArm", { flexion: 30 })]), weight: 1 },
    ]);
    assert.equal(disjoint.joints.length, 2, "disjoint joints combine");
    assert.equal(
      disjoint.joints[0]!.bone,
      "leftUpperLeg",
      "joint order is first appearance",
    );
    assert.ok(
      nclose(axis(disjoint, "leftUpperLeg", "flexion")!, 20),
      "leg survives",
    );
    assert.ok(
      nclose(axis(disjoint, "leftUpperArm", "flexion")!, 30),
      "arm survives",
    );
    assert.deepEqual(
      namedFacts([
        ["disjointRoot", (): boolean => disjoint.root !== null],
        [
          "ncloseDisjointRoot",
          (): boolean =>
            disjoint.root !== null && nclose(disjoint.root.translation.x, 5),
        ],
      ]),
      { disjointRoot: true, ncloseDisjointRoot: true },
      "root from the rooted layer",
    );
    assert.equal(
      disjoint.skeleton,
      "skeleton-1",
      "skeleton from the first layer",
    );

    // 5. ownsRoot wins over a later rooted layer
    const owned: IAutoMoviePose = blend([
      { pose: makePose([joint("hips")], rootAt(2)), weight: 1, ownsRoot: true },
      { pose: makePose([joint("chest")], rootAt(9)), weight: 1 },
    ]);
    assert.deepEqual(
      namedFacts([
        ["ownedRoot", (): boolean => owned.root !== null],
        [
          "ncloseOwnedRoot",
          (): boolean =>
            owned.root !== null && nclose(owned.root.translation.x, 2),
        ],
      ]),
      { ownedRoot: true, ncloseOwnedRoot: true },
      "owning layer's root wins",
    );

    // 6. no owning layer → last non-null root (null-first does not clear it)
    const lastRoot: IAutoMoviePose = blend([
      { pose: makePose([joint("hips")]), weight: 1 },
      { pose: makePose([joint("chest")], rootAt(7)), weight: 1 },
    ]);
    assert.deepEqual(
      namedFacts([
        ["lastRootRoot", (): boolean => lastRoot.root !== null],
        [
          "ncloseLastRootRoot",
          (): boolean =>
            lastRoot.root !== null && nclose(lastRoot.root.translation.x, 7),
        ],
      ]),
      { lastRootRoot: true, ncloseLastRootRoot: true },
      "last non-null root wins",
    );

    // 7. empty rejected
    assert.ok(
      throwsError(
        (): IAutoMoviePose => blend([]),
        "blend poses must not be empty",
      ),
      "empty layer list rejected",
    );
  });
});

describe("AutoMovieEngineMotionSampling.prepareMergePoses", (): void => {
  /**
   * Observe ordered pose composition through mergePoses: disjoint joints survive,
   * repeated bones and non-null roots use the later owner, and empty input
   * rejects the absent base pose.
   *
   * Scenarios:
   *
   * 1. Disjoint leg 20/arm 30 produce two joints, keep root X 5 through a later null
   *    root and retain skeleton-1.
   * 2. A repeated spine produces one joint with later flexion 50 rather than 10.
   * 3. Later non-null root X 9 replaces X 2; the final empty-input assertion
   *    requires the documented error.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs actual mergePoses on disjoint, colliding and rooted input lists and observes populations, selected flexions/root X, skeleton id and empty-input refusal. Concatenating collisions, averaging joints or clearing a root with null contradicts these assertions.
   * @evidence contracts/development/testing.md#independent-expectations Literal counts, skeleton-1 and selected 20/30/50/5/9 values follow ordered last-writer composition; nclose retains its original tolerance and the empty error text is literal. Inputs share a skeleton id, so the skeleton assertion does not distinguish first versus later skeleton selection; other joint axes and root rotation/scale are not compared.
   * @evidence contracts/development/common.md#meaningful-documentation Lists the 3 numbered scenarios it runs, each sentence naming the input and the behavior it pins (first: Disjoint leg 20/arm 30 produce two joints, keep root X 5 through a later null root and retain skeleton-1.).
   */
  test("observe ordered pose composition through mergePoses", (): void => {
    const merge = AutoMovieEngineMotionSampling.prepareMergePoses();
    // 1. disjoint join, root from the rooted (covers root non-null and null)
    const merged: IAutoMoviePose = merge([
      makePose([joint("leftUpperLeg", { flexion: 20 })], rootAt(5)),
      makePose([joint("leftUpperArm", { flexion: 30 })]),
    ]);
    assert.equal(merged.joints.length, 2, "disjoint joints combine");
    assert.ok(
      nclose(flexionOf(merged, "leftUpperLeg"), 20),
      "the leg's flexion survives",
    );
    assert.ok(
      nclose(flexionOf(merged, "leftUpperArm"), 30),
      "the arm's flexion survives",
    );
    assert.deepEqual(
      namedFacts([
        ["mergedRoot", (): boolean => merged.root !== null],
        [
          "ncloseMergedRoot",
          (): boolean =>
            merged.root !== null && nclose(merged.root.translation.x, 5),
        ],
      ]),
      { mergedRoot: true, ncloseMergedRoot: true },
      "root taken from the rooted pose, not cleared by the null one",
    );
    assert.equal(merged.skeleton, "skeleton-1", "skeleton from the first pose");

    // 2. same bone → later wins
    const overridden: IAutoMoviePose = merge([
      makePose([joint("spine", { flexion: 10 })]),
      makePose([joint("spine", { flexion: 50 })]),
    ]);
    assert.equal(
      overridden.joints.length,
      1,
      "same-bone merge keeps one joint",
    );
    assert.ok(
      nclose(flexionOf(overridden, "spine"), 50),
      "the later joint wins",
    );

    // 3. two roots → last wins
    const twoRoots: IAutoMoviePose = merge([
      makePose([joint("hips")], rootAt(2)),
      makePose([joint("chest")], rootAt(9)),
    ]);
    assert.deepEqual(
      namedFacts([
        ["twoRootsRoot", (): boolean => twoRoots.root !== null],
        [
          "ncloseTwoRootsRoot",
          (): boolean =>
            twoRoots.root !== null && nclose(twoRoots.root.translation.x, 9),
        ],
      ]),
      { twoRootsRoot: true, ncloseTwoRootsRoot: true },
      "the last non-null root wins",
    );

    assert.ok(
      throwsError(
        (): IAutoMoviePose => merge([]),
        "merge poses must not be empty",
      ),
      "empty pose merge rejects missing base pose",
    );
  });
});

describe("AutoMovieEngineMotionSampling.prepareCarriedAcceleration", (): void => {
  /** The carried duration, seconds. */
  const D: number = 0.4;

  /** Rounding of the quintic's few products, seconds squared. */
  const ROUNDING: number = 1e-12;

  /** The difference step for the derivatives, seconds. */
  const H: number = 1e-6;

  /**
   * `carriedAcceleration` is the quintic Hermite basis of a unit initial
   * acceleration over a duration `D`: `D^2 u^2 (1 - u)^3 / 2` with `u = elapsed /
   * D` clamped into [0, 1], zero value and slope and unit acceleration at the
   * start, zero value, slope and acceleration at the end.
   *
   * Scenarios:
   *
   * 1. Interior values at a fifth, a half and four fifths of the duration match
   *    the quintic at those rational times.
   * 2. The term is zero at both ends and outside them.
   * 3. Its peak is `PEAK = 54 / 3125` squared durations at two fifths of the
   *    duration, higher than its neighbours a hundredth away.
   * 4. Near the cut, `2 f(h) / h^2` approximates the initial acceleration of 1
   *    within `4 h / D`. The quotient `f(h) / h` approximates zero slope within `h`.
   * 5. Sampling a reader prepared with a duration of 0 or less throws.
   * 6. A long finite carry gives finite displacement near the cut and at its
   *    midpoint, and zero at and after the end.
   * 7. An infinite carry extends the unit initial acceleration indefinitely.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the unit-acceleration basis, its interior and out-of-window values, the peak, its initial derivatives, deferred refusal, the long finite carry and the infinite limit.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares `prepareCarriedAcceleration` once per duration. Samples across the curve and around the peak, checks the peak helper and refusal on sampling, and exercises the finite and infinite duration extremes.
   * @evidence contracts/development/testing.md#independent-expectations Evaluating the quintic at rational times gives the three interior constants and the peak 54D²/3125 at u = 2/5. The small-time ratios approach unit acceleration and zero slope. The long finite midpoint is D²/64, while its early read is within 1e-12 of the infinite limit, t²/2.
   */
  test("`carriedAcceleration` is the quintic Hermite basis of a unit initial acceleration over a duration `D`", (): void => {
    const read: (t: number) => number =
      AutoMovieEngineMotionSampling.prepareCarriedAcceleration(D);

    // 1. The interior.
    for (const [u, displacement] of [
      [1 / 5, 32 / 3125],
      [1 / 2, 1 / 64],
      [4 / 5, 8 / 3125],
    ] as const)
      assert.ok(
        nclose(read(u * D), D * D * displacement, ROUNDING),
        `interior at ${u}`,
      );

    // 2. Zero at the ends and outside.
    for (const elapsed of [-D, 0, D, 2 * D])
      assert.ok(nclose(read(elapsed), 0, ROUNDING), `zero at ${elapsed} s`);

    // 3. The peak.
    const peak: number = read((2 * D) / 5);
    assert.ok(
      nclose(
          AutoMovieEngineMotionSampling.carriedAccelerationPeak(),
          54 / 3125,
          1e-15,
        ) &&
          nclose(peak, (D * D * 54) / 3125, ROUNDING) &&
          read((2 * D) / 5 - D / 100) < peak &&
          read((2 * D) / 5 + D / 100) < peak,
      "the peak at two fifths",
    );

    // 4. The start's acceleration and slope.
    const near: number = read(H);
    assert.ok(
      nclose((2 * near) / (H * H), 1, (4 * H) / D) && nclose(near / H, 0, H),
      "unit acceleration and zero slope at the cut",
    );

    // 5. Refusals.
    for (const duration of [0, -1]) {
      const readInvalidDuration: (t: number) => number =
        AutoMovieEngineMotionSampling.prepareCarriedAcceleration(duration);
      assert.ok(
        throwsError(() => readInvalidDuration(0.1), "needs a positive duration"),
        `sampling a duration of ${duration} is refused`,
      );
    }

    // 6. Both squared duration and squared midpoint exceed the number range.
    const duration: number = 2 ** 513;
    const readLong: (t: number) => number =
      AutoMovieEngineMotionSampling.prepareCarriedAcceleration(duration);
    assert.ok(
      nclose(readLong(2), 2, ROUNDING),
      "the long carry keeps finite displacement near the cut",
    );
    assert.ok(
      nclose(readLong(duration / 2) / 2 ** 1020, 1, 1e-14),
      "the long carry keeps finite displacement at the midpoint",
    );
    assert.ok(
      nclose(readLong(duration), 0, 0) && nclose(readLong(Infinity), 0, 0),
      "the long carry reaches exact zero at and after the end",
    );

    // 7. With no end, displacement grows at unit acceleration after the cut.
    const readUnbounded: (t: number) => number =
      AutoMovieEngineMotionSampling.prepareCarriedAcceleration(Infinity);
    assert.ok(
      nclose(readUnbounded(-2), 0, 0) &&
        nclose(readUnbounded(0), 0, 0) &&
        nclose(readUnbounded(2), 2, ROUNDING) &&
        nclose(readUnbounded(8), 32, ROUNDING),
      "an infinite carry keeps its initial acceleration",
    );
  });
});

describe("AutoMovieEngineMotionSampling.prepareCarriedRate", (): void => {
  /** Rounding of the quintic's few products, seconds. */
  const ROUNDING: number = 1e-12;

  /** The difference step for the slopes, seconds. */
  const H: number = 1e-6;

  /** The carried duration, seconds. */
  const D: number = 0.4;

  /**
   * `carriedRate` is the quintic Hermite basis of a unit initial velocity over a
   * duration `D`: `D (u - 6 u^3 + 8 u^4 - 3 u^5)` with `u = elapsed / D` clamped
   * into [0, 1].
   *
   * Scenarios:
   *
   * 1. Interior values at a fifth, a half and four fifths of the duration match
   *    the quintic at those rational times.
   * 2. The term is zero at both ends and outside them.
   * 3. Its peak is `PEAK = 16 / 81` durations at a third of the duration, higher
   *    than its neighbours a hundredth of the duration away.
   * 4. It leaves the cut at unit slope and arrives at zero slope; a one-sided
   *    difference over a microsecond differs from the slope by `6 (h / D)^2` at
   *    the start, far under the tolerance.
   * 5. Sampling a reader prepared with a duration of 0 or less throws.
   * 6. A long finite carry preserves a tiny elapsed time and the cubic taper
   *    one representable time before the end.
   * 7. An infinite carry extends the unit initial slope indefinitely.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the initial-velocity basis, its peak and endpoint slopes, deferred refusal, the long finite carry and the infinite limit.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares `prepareCarriedRate` once per duration and reads it at elapsed seconds. Samples test shape and peak, both slopes, refusal on sampling and the finite and infinite duration extremes.
   * @evidence contracts/development/testing.md#independent-expectations Evaluating the quintic at rational times gives the three interior constants and the peak 16D/81 at u = 1/3. One-sided slope errors are below 1e-9. At the long finite probes the starting linear term and the ending cubic term have relative errors below 1e-14. The infinite limit is elapsed seconds after the cut.
   */
  test("`carriedRate` is the quintic Hermite basis of a unit initial velocity over a duration `D`", (): void => {
    const read: (t: number) => number =
      AutoMovieEngineMotionSampling.prepareCarriedRate(D);

    // 1. The interior.
    for (const [u, displacement] of [
      [1 / 5, 512 / 3125],
      [1 / 2, 5 / 32],
      [4 / 5, 68 / 3125],
    ] as const)
      assert.ok(
        nclose(read(u * D), D * displacement, ROUNDING),
        `interior at ${u}`,
      );

    // 2. Zero at the ends and outside.
    for (const elapsed of [-D, 0, D, 2 * D])
      assert.ok(nclose(read(elapsed), 0, ROUNDING), `zero at ${elapsed} s`);

    // 3. The peak.
    const peak: number = read(D / 3);
    assert.ok(
      nclose(AutoMovieEngineMotionSampling.carriedRatePeak(), 16 / 81, 1e-15) &&
        nclose(peak, (D * 16) / 81, ROUNDING) &&
        read(D / 3 - D / 100) < peak &&
        read(D / 3 + D / 100) < peak,
      "the peak at a third",
    );

    // 4. The end slopes.
    assert.ok(
      nclose((read(H) - read(0)) / H, 1, 1e-9),
      "unit slope at the cut",
    );
    assert.ok(
      nclose((read(D) - read(D - H)) / H, 0, 1e-9),
      "zero slope at the end",
    );

    // 5. Refusals.
    for (const duration of [0, -1]) {
      const readInvalidDuration: (t: number) => number =
        AutoMovieEngineMotionSampling.prepareCarriedRate(duration);
      assert.ok(
        throwsError(() => readInvalidDuration(0.1), "needs a positive duration"),
        `sampling a duration of ${duration} is refused`,
      );
    }

    // 6. At the start t / D rounds to zero. The end's leading term is 4 D (1 - u)^3.
    const duration: number = 2 ** 1023;
    const readLong: (t: number) => number =
      AutoMovieEngineMotionSampling.prepareCarriedRate(duration);
    const early: number = 2 ** -53;
    assert.ok(
      nclose(readLong(early) / early, 1, 1e-14),
      "the long carry keeps a tiny elapsed time",
    );
    assert.ok(
      nclose(readLong(duration - 2 ** 970) / 2 ** 866, 1, 1e-14),
      "the long carry retains its taper one time step before the end",
    );

    // 7. With no end, displacement grows at unit rate after the cut.
    const readUnbounded: (t: number) => number =
      AutoMovieEngineMotionSampling.prepareCarriedRate(Infinity);
    assert.ok(
      nclose(readUnbounded(-2), 0, 0) &&
        nclose(readUnbounded(0), 0, 0) &&
        nclose(readUnbounded(2), 2, ROUNDING) &&
        nclose(readUnbounded(8), 8, ROUNDING),
      "an infinite carry keeps its initial velocity",
    );
  });
});

describe("AutoMovieEngineMotionSampling.prepareInertializeOffset", (): void => {
  /** Rounding of the quintic's few products, in the offset's unit. */
  const ROUNDING: number = 1e-12;

  /**
   * `prepareInertializeOffset` decays a transition offset on Bollo's quintic (GDC 2018):
   * it starts at the offset `x0` with its velocity `v0`, ends at the decay time
   * `t1` with zero value, velocity and acceleration, and, unless passing through
   * is asked for, shortens `t1` to `-5 x0 / v0` for a velocity heading to zero so
   * the offset never crosses it.
   *
   * At half the decay time the quintic is `(3 x0 + v0 t1 / 2) / 16`, worked by
   * hand from `s^4 (b + c s)` at `s = t1 / 2`; a zero offset carried by a rate is
   * the lobe `v0 s^4 t / t1^4`, `256 v0 t1 / 3125` at `t = t1 / 5`. Both are
   * closed forms of the talk, not of the code.
   *
   * Scenarios:
   *
   * 1. An offset of 0.3 moving away at 1.2 per second over 0.5 s: no clamp, the
   *    value and velocity at the cut are `x0` and `v0`, 0.075 at 0.25 s, and zero
   *    value and velocity from 0.5 s on.
   * 2. An offset of 0.01 heading to zero at -24 per second over 0.3 s is clamped to
   *    `0.05 / 24` s and stays on its own side of zero.
   * 3. The same offset passing through runs the whole 0.3 s, crosses zero and
   *    overshoots by no more than the talk's bound, the velocity in excess of `5
   *    |x0| / t1` times `256 t1 / 3125`.
   * 4. A zero offset with a rate of 1 rises to `256 t1 / 3125` at a fifth of the
   *    decay and returns to zero.
   * 5. Before the cut the offset is its value at the cut.
   * 6. A decay time of 0 is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the quintic continuation, shorter no-cross decay, bounded pass-through, rate-only lobe, and invalid decay.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares each offset once and reads it at the cut, selected interior times, before the cut, and at or after decay. The same closing offset tests both crossing policies.
   * @evidence contracts/development/testing.md#independent-expectations The hand-derived half-decay quintic gives 0.075 for the moving-away case. The no-cross clamp is 0.05/24 s. Pass-through overshoot is bounded by the excess closing rate times 256D/3125, the same quintic's peak rate-only factor at elapsed D/5.
   */
  test("`prepareInertializeOffset` decays a transition offset on Bollo's quintic (GDC 2018)", (): void => {
    // 1. Moving away: the whole decay time.
    const movingAway: (t: number) => IAutoMovieInertializeOffset.IState =
      AutoMovieEngineMotionSampling.prepareInertializeOffset(0.3, 1.2, 0.5);
    const cut: IAutoMovieInertializeOffset.IState = movingAway(0);
    assert.ok(
      nclose(cut.value, 0.3, ROUNDING) &&
        nclose(cut.velocity, 1.2, ROUNDING) &&
        cut.duration === 0.5,
      "value and velocity continue the cut",
    );
    assert.ok(
      nclose(movingAway(0.25).value, 0.075, ROUNDING),
      "the quintic at half the decay",
    );
    for (const elapsed of [0.5, 0.8]) {
      const settled: IAutoMovieInertializeOffset.IState = movingAway(elapsed);
      assert.ok(
        nclose(settled.value, 0, ROUNDING) &&
          nclose(settled.velocity, 0, ROUNDING) &&
          settled.duration === 0.5,
        `settled at ${elapsed} s`,
      );
    }

    // 2. Heading to zero: clamped, never crossing.
    const clamp: number = 0.05 / 24;
    const clamped: (t: number) => IAutoMovieInertializeOffset.IState =
      AutoMovieEngineMotionSampling.prepareInertializeOffset(0.01, -24, 0.3);
    assert.ok(
      nclose(clamped(0).duration, clamp, 1e-15),
      "the clamp shortens the decay",
    );
    for (const share of [0.1, 0.5, 0.9])
      assert.ok(
        clamped(share * clamp).value >= 0,
        `the clamped offset stays positive at ${share} of its decay`,
      );

    // 3. Passing through: bounded overshoot.
    const through: IAutoMovieInertializeOffset.IState =
      AutoMovieEngineMotionSampling.prepareInertializeOffset(
        0.01,
        -24,
        0.3,
        true,
      )(0.06);
    const bound: number = ((24 - (5 * 0.01) / 0.3) * 256 * 0.3) / 3125;
    assert.ok(
      through.duration === 0.3 && through.value < 0 && -through.value <= bound,
      "passing through overshoots within the bound",
    );

    // 4. A zero offset carried by a rate.
    const rateOnly: (t: number) => IAutoMovieInertializeOffset.IState =
      AutoMovieEngineMotionSampling.prepareInertializeOffset(0, 1, 0.3);
    assert.ok(
      nclose(rateOnly(0.06).value, (256 * 0.3) / 3125, ROUNDING) &&
        rateOnly(0.3).value === 0,
      "the lobe of a carried rate",
    );

    // 5. Before the cut.
    assert.ok(nclose(movingAway(-1).value, 0.3, ROUNDING), "before the cut");

    // 6. No decay time.
    assert.ok(
      throwsError(() =>
        AutoMovieEngineMotionSampling.prepareInertializeOffset(1, 0, 0),
      ),
      "a decay time of 0 is refused",
    );
  });
});

describe("AutoMovieEngineMotionSampling.prepareMinimumJerk", (): void => {
  /** Rounding of a quintic's evaluation, units of the displacement. */
  const ROUNDING: number = 1e-12;

  /** The half step a seam's continuity is read across, seconds. */
  const H: number = 1e-6;

  /**
   * `prepareMinimumJerk` prepares Flash and Hogan's (1985) normalised rest-to-rest movement,
   * `s(u) = u³ (10 − 15 u + 6 u²)` with rate `30 u² (1 − u)²`, held at its ends;
   * `prepareSuperposeMinimumJerk` prepares a sum of such units, each its own start, end and
   * displacement (Flash and Henis 1991), so overlapping units add.
   *
   * Scenarios:
   *
   * 1. The share and rate at −1, 0, ¼, ½, ¾, 1 and 2 are the closed form, the time
   *    clamped.
   * 2. An empty unit list returns a fresh copy of the origin.
   * 3. A 2 m unit along +X over 0 to 1 s and a −1 m unit along Y over 1 to 2 s: at
   *    0.5 s x = 4 moving at 15/8 · 2 = 3.75; at 1 s x = 5 at rest; from 2 s y =
   *    1.
   * 4. The Y unit started at 0.25 s overlaps the X unit: at 0.5 s y = 2 − s(¼) = 2 −
   *    53/512, and across 0.25, 1 and 1.25 s the position, velocity and
   *    acceleration carry, each changing by no more than its next derivative's
   *    peak over the step.
   * 5. A unit of no duration is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names clamped rest-to-rest easing, fresh output with no units, consecutive and overlapping units, and zero duration refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the scalar basis directly and the trajectory superposition with typed displacement units. Values and derivatives are checked at interior times and across the start and end of concurrent units.
   * @evidence contracts/development/testing.md#independent-expectations The polynomial u³(10 - 15u + 6u²) and its derivatives give the selected shares and rates. The overlapping Y unit contributes -53/512 m at 0.5 s. Near each seam, the next derivative's peak bounds the change in position, velocity, and acceleration.
   */
  test("`prepareMinimumJerk` prepares Flash and Hogan's (1985) normalised rest-to-rest movement, `s(u) = u³ (10 − 15 u + 6 u²)` with rate `30 u² (1 − u)²`, held at its ends", (): void => {
    // 1. The normalised unit.
    const { share, rate } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
    const remainder = AutoMovieEngineMotionSampling.prepareMinimumJerkRemainder();
    assert.ok(
      [-1, 0, 0.25, 0.5, 0.75, 1, 2].every((t: number): boolean => {
        const u: number = Math.max(0, Math.min(1, t));
        return (
          nclose(share(t), u ** 3 * (10 - 15 * u + 6 * u * u), ROUNDING) &&
          nclose(rate(t), 30 * u * u * (1 - u) ** 2, ROUNDING)
        );
      }),
      "the closed form, clamped",
    );

    // The factor is exact in binary64 at these phases: 10 - 15 / 4 + 6 / 16 is
    // 53 / 8, and 15 * 2^-400 vanishes beside 10.
    const remainders: [number, number][] = [
      [0, 10],
      [2 ** -400, 10],
      [0.25, 53 / 8],
      [1, 1],
    ];
    assert.ok(
      remainders.every(([phase, expected]: [number, number]): boolean =>
        nclose(remainder(phase), expected, 0),
      ),
      "the remaining factor stays representable before a tiny phase is cubed",
    );

    // 2. No unit.
    const origin: IAutoMovieVector3 = { x: 3, y: 2, z: 1 };
    const empty: IAutoMovieVector3 =
      AutoMovieEngineMotionTrajectory.prepareSuperposeMinimumJerkPosition([])(
        origin,
        0,
      );
    assert.ok(
      empty !== origin && empty.x === 3 && empty.y === 2 && empty.z === 1,
      "no unit leaves the origin",
    );

    // 3. Two units in turn.
    const units: IAutoMovieSuperposeMinimumJerk.IUnit[] = [
      { start: 0, end: 1, displacement: { x: 2, y: 0, z: 0 } },
      { start: 1, end: 2, displacement: { x: 0, y: -1, z: 0 } },
    ];
    const at = AutoMovieEngineMotionTrajectory.prepareSuperposeMinimumJerk(
      units,
    ).bind(undefined, origin);
    const midpoint: IAutoMovieSuperposeMinimumJerk.IState = at(0.5);
    const seam: IAutoMovieSuperposeMinimumJerk.IState = at(1);
    assert.ok(
      nclose(midpoint.position.x, 4, ROUNDING) &&
        nclose(midpoint.velocity.x, 3.75, ROUNDING) &&
        nclose(seam.position.x, 5, ROUNDING) &&
        nclose(seam.velocity.x, 0, ROUNDING) &&
        nclose(at(2).position.y, 1, ROUNDING) &&
        nclose(at(1e9).position.y, 1, ROUNDING),
      "two units in turn",
    );

    // 4. Overlapping units.
    const overlapping: IAutoMovieSuperposeMinimumJerk.IUnit[] = [
      units[0]!,
      { ...units[1]!, start: 0.25, end: 1.25 },
    ];
    const overlapAt =
      AutoMovieEngineMotionTrajectory.prepareSuperposeMinimumJerk(
        overlapping,
      ).bind(undefined, origin);
    const point: IAutoMovieVector3 =
      AutoMovieEngineMotionTrajectory.prepareSuperposeMinimumJerkPosition(
        overlapping,
      )(origin, 0.5);
    assert.ok(
      nclose(point.x, 4, ROUNDING) &&
        nclose(point.y, 2 - 53 / 512, ROUNDING) &&
        [0.25, 1, 1.25].every((seam: number): boolean => {
          const left: IAutoMovieSuperposeMinimumJerk.IState =
            overlapAt(seam - H);
          const right: IAutoMovieSuperposeMinimumJerk.IState =
            overlapAt(seam + H);
          return (["x", "y"] satisfies (keyof IAutoMovieVector3)[]).every(
            (axis: keyof IAutoMovieVector3): boolean =>
              Math.abs(left.position[axis] - right.position[axis]) <= 2 * H * 4 &&
              Math.abs(left.velocity[axis] - right.velocity[axis]) <=
                2 * H * 60 &&
              Math.abs(left.acceleration[axis] - right.acceleration[axis]) <=
                2 * H * 2000,
          );
        }),
      "overlapping units add and carry across their seams",
    );

    // 5. No duration.
    assert.ok(
      throwsError(
        (): IAutoMovieSuperposeMinimumJerk.IState =>
          AutoMovieEngineMotionTrajectory.prepareSuperposeMinimumJerk([
            { ...units[1]!, end: units[1]!.start },
          ])(origin, 1),
      ),
      "a unit of no duration is refused",
    );
  });
});

describe("AutoMovieEngineMotionSampling.prepareSamplePoseVelocity", (): void => {
  /** Agreement of a one-sided difference with an exact slope, units per second. */
  const SLOPE: number = 1e-6;

  /**
   * A knee flexing at 33.7 degrees a second from 10, rounded to hundredths or
   * not.
   */
  function knee(t: number, rounded: boolean): IAutoMoviePose {
    const flexion: number = 10 + 33.7 * t;
    return {
      skeleton: "knee",
      root: null,
      joints: [
        {
          bone: "leftLowerLeg",
          flexion: rounded ? Math.round(flexion * 100) / 100 : flexion,
          abduction: 0,
          twist: 0,
        },
      ],
    };
  }

  /**
   * A root with a kink at 0 s: x = max(t, 0) + t², z = t, turned about +Y by 2
   * max(t, 0) radians (the quaternion of half angle max(t, 0)).
   */
  function kinked(t: number): IAutoMoviePose {
    const a: number = Math.max(t, 0);
    return {
      skeleton: "root",
      joints: [],
      root: {
        translation: { x: a + t * t, y: 0, z: t },
        rotation: { x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) },
        scale: { x: 1, y: 1, z: 1 },
      },
    };
  }

  /**
   * `samplePoseVelocity` reads a shown pose and its rates by a one-sided or
   * centred difference over a step: a continuation reader, when given, supplies
   * the rate without replacing the shown pose, and `tolerance` is the rounding a
   * continuation may carry, `0.01 h 3125 / (8 · 256 · T)` for a step h over a
   * decay T.
   *
   * Scenarios:
   *
   * 1. A knee shown rounded to hundredths, continued exactly: the shown flexion is
   *    the rounded one and the rate is 33.7; read from the rounded pose alone the
   *    rate is off by more than a degree a second.
   * 2. The tolerance at h = 1e-3 and T = 0.4 is the closed form; a step or decay of
   *    zero is refused.
   * 3. The kinked root: before 0 s it moves at (0, 0, 1) turning at 0, after it at
   *    (1, 0, 1) turning at 2 rad/s (the quaternion's half angle), at 0.5 s at
   *    (2, 0, 1); centred at the kink it reads the mean, 0.5 and 1.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names continuation-based rates, the rounding budget, rejected zero parameters, and one-sided and centered readings at a kink.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public sampler with a rounded pose source and an exact continuation, then without the continuation and on a piecewise-linear root. The tolerance helper receives valid and zero parameters directly.
   * @evidence contracts/development/testing.md#independent-expectations A linear knee continuation gives 33.7 degrees per second despite a hundredth-degree display quantization. The stated quintic budget gives the expected tolerance at a 0.001 s step and 0.4 s decay. The centered difference at the kink averages its two translational and rotational rates.
   */
  test("reads a shown pose and its rates by a difference over a step", (): void => {
    // 1. A continuation.
    function shown(t: number): IAutoMoviePose {
      return knee(t, true);
    }
    const codec = AutoMovieEngineKinematics.preparePoseJointCodec();
    const after = AutoMovieEngineMotionSampling.prepareSamplePoseVelocity(
      codec,
      0.001,
      "after",
    );
    const continued = after(shown, 0.4, (t: number): IAutoMoviePose =>
      knee(t, false),
    );
    const kneeIndex: number = AutoMovieEngineBoneIndex.leftLowerLeg;
    assert.equal(
      continued.pose.joints[0]!.flexion,
      shown(0.4).joints[0]!.flexion,
      "the shown pose is the rounded one",
    );
    assert.ok(
      nclose(continued.velocity.joints[kneeIndex]![0], 33.7, 1e-9),
      "the continuation's rate",
    );
    assert.ok(
      Math.abs(after(shown, 0.4).velocity.joints[kneeIndex]![0] - 33.7) > 1,
      "the rounded pose alone misreads the rate",
    );

    // 2. The tolerance.
    assert.ok(
      nclose(
        AutoMovieEngineMotionSampling.samplePoseVelocityTolerance(0.001, 0.4),
        (0.01 * 0.001 * 3125) / (8 * 256 * 0.4),
        1e-18,
      ),
      "the continuation tolerance",
    );
    assert.ok(
      throwsError((): number =>
        AutoMovieEngineMotionSampling.samplePoseVelocityTolerance(0, 0.4),
      ),
      "a zero step is refused",
    );
    assert.ok(
      throwsError((): number =>
        AutoMovieEngineMotionSampling.samplePoseVelocityTolerance(0.001, 0),
      ),
      "a zero decay is refused",
    );

    // 3. One-sided and centred at a kink.
    const before = AutoMovieEngineMotionSampling.prepareSamplePoseVelocity(
      codec,
      0.001,
      "before",
    );
    const both = AutoMovieEngineMotionSampling.prepareSamplePoseVelocity(codec);
    function read(
      t: number,
      side: "before" | "after" | "both",
    ): IAutoMoviePoseVelocity {
      return (side === "before" ? before : side === "after" ? after : both)(
        kinked,
        t,
      ).velocity;
    }
    const cases: readonly (readonly [
      number,
      "before" | "after",
      number,
      number,
    ])[] = [
      [0, "before", 0, 0],
      [0, "after", 1, 2],
      [0.5, "after", 2, 2],
    ];
    for (const [t, side, dx, turn] of cases) {
      const v: IAutoMoviePoseVelocity = read(t, side);
      assert.ok(nclose(v.linear.x, dx, SLOPE), `x rate ${side} ${t} s`);
      assert.ok(nclose(v.linear.z, 1, SLOPE), `z rate ${side} ${t} s`);
      assert.ok(nclose(v.angular.y, turn, SLOPE), `turn rate ${side} ${t} s`);
    }
    assert.ok(nclose(read(0, "both").linear.x, 0.5, SLOPE), "centred x rate");
    assert.ok(nclose(read(0, "both").angular.y, 1, SLOPE), "centred turn rate");
  });
});

describe("AutoMovieEngineMotionSampling.prepareInertializePose", (): void => {
  /** The requested decay time, seconds. */
  const DECAY: number = 0.3;

  /** Rounding of a rotation round trip through the joint chart, degrees. */
  const ANGLE: number = 1e-9;

  /** Rounding of the quintic's few products, metres. */
  const ROUNDING: number = 1e-12;

  /** The displayed pose of a transition for an elapsed time and a target pose. */
  type Blend = (elapsed: number, pose: IAutoMoviePose) => IAutoMoviePose;

  function pose(flexion: number, x: number): IAutoMoviePose {
    return {
      skeleton: "knee",
      root: {
        translation: { x, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      joints: [{ bone: "leftLowerLeg", flexion, abduction: 0, twist: 0 }],
    };
  }
  function state(
    flexion: number,
    x: number,
    rate: number,
  ): IAutoMoviePoseState {
    return {
      pose: pose(flexion, x),
      velocity: {
        joints: [],
        spins: [],
        linear: { x: rate, y: 0, z: 0 },
        angular: { x: 0, y: 0, z: 0 },
      },
    };
  }
  function knee(shown: IAutoMoviePose): number[] {
    return shown.joints
      .filter(
        (joint: IAutoMovieJointPose): boolean => joint.bone === "leftLowerLeg",
      )
      .flatMap((joint: IAutoMovieJointPose): number[] => [
        joint.flexion ?? 0,
        joint.abduction ?? 0,
        joint.twist ?? 0,
      ]);
  }
  function bent(shown: IAutoMoviePose, flexion: number): boolean {
    const angles: number[] = knee(shown);
    return (
      angles.length === 3 &&
      nclose(angles[0]!, flexion, ANGLE) &&
      nclose(angles[1]!, 0, ANGLE) &&
      nclose(angles[2]!, 0, ANGLE)
    );
  }
  function root(shown: IAutoMoviePose): IAutoMovieVector3 {
    return shown.root!.translation;
  }

  /**
   * `inertializePose` shows the target pose plus the source's offset from it at
   * the cut, decayed on Bollo's quintic (GDC 2018): a joint's rotation offset
   * about its own axis and the root translation per axis.
   *
   * The states are synthetic. Without a rig every joint is a ball joint, so a
   * knee bent 40° at the cut over a target of 10° carries a 30° offset about the
   * flexion axis; at rest its quintic is `3 x0 / 16` at half the decay (`(3 x0 +
   * v0 t1 / 2) / 16` with `v0 = 0`), so the knee shows 10 + 5.625°. The root
   * translation decays per axis with its rate, by the same quintic
   * (`bolloOffset`).
   *
   * Scenarios:
   *
   * 1. At the cut the knee shows the source's 40°; at half the decay 15.625° about
   *    the same axis; from the decay time on exactly the target's angles,
   *    whatever the target pose does then.
   * 2. Equal source and target joints show the target's angles at once.
   * 3. A root 0.2 m off with a rate of 1.5 m/s away from the target starts at the
   *    source's place and slope and reaches the target at the decay time.
   * 4. A root 0.01 m off closing at 24 m/s stops at the target within its clamped
   *    decay, and passes through it when asked to, by the quintic over the whole
   *    decay.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the knee's carry from the cut, moving target once settled, zero initial angle offset, and the root's clamp and pass-through variants.
   * @evidence contracts/development/testing.md#behavioral-verification Creates synthetic pose and rate records, builds `inertializePose` continuations, and reads their knee articulation and root position during and after transition.
   * @evidence contracts/development/testing.md#independent-expectations A 30-degree zero-rate knee offset leaves 3/16 of its size halfway through, above a 10-degree target at 15.625 degrees. The root continuation starts 0.2 m away at 1.5 m/s. A scalar Bollo quintic supplies comparisons for the root's carried offset and allowed crossing.
   */
  test("decays the source's offset from the target on Bollo's quintic", (): void => {
    const codec = AutoMovieEngineKinematics.preparePoseJointCodec();
    function prepareBlend(
      source: IAutoMoviePoseState,
      target: IAutoMoviePoseState,
      through: boolean = false,
    ): Blend {
      return AutoMovieEngineMotionSampling.prepareInertializePose(
        source,
        target,
        DECAY,
        through,
        codec,
      );
    }

    // 1. The knee's rotation offset.
    const knees: Blend = prepareBlend(state(40, 0, 0), state(10, 0, 0));
    assert.ok(bent(knees(0, pose(10, 0)), 40), "the cut shows the source");
    assert.ok(
      bent(knees(DECAY / 2, pose(10, 0)), 10 + (3 * 30) / 16),
      "half the decay shows 3/16 of the offset",
    );
    assert.deepEqual(
      [knee(knees(DECAY, pose(10, 0))), knee(knees(0.5, pose(0, 0)))],
      [
        [10, 0, 0],
        [0, 0, 0],
      ],
      "the decay time shows the target's own angles",
    );

    // 2. No joint offset.
    assert.deepEqual(
      knee(prepareBlend(state(10, 0, 0), state(10, 0, 0))(0, pose(25, 0))),
      [25, 0, 0],
      "equal joints show the target at once",
    );

    // 3. The root moving away from its target.
    const away: Blend = prepareBlend(state(10, 0.2, 1.5), state(10, 0, 0));
    const h: number = 1e-6;
    assert.ok(
      vclose(root(away(0, pose(10, 0))), { x: 0.2, y: 0, z: 0 }, ROUNDING),
      "the root starts at the source's place",
    );
    assert.ok(
      nclose((root(away(h, pose(10, 0))).x - 0.2) / h, 1.5, 1e-4),
      "the root starts at the source's slope",
    );
    assert.ok(
      nclose(
        root(away(DECAY / 2, pose(10, 0))).x,
        bolloOffset(0.2, 1.5, DECAY, DECAY / 2),
        ROUNDING,
      ),
      "the root decays by the quintic",
    );
    assert.equal(
      root(away(DECAY, pose(10, 0))).x,
      0,
      "the root reaches the target at the decay time",
    );

    // 4. The root closing on its target.
    function closing(through: boolean): number {
      return root(
        prepareBlend(state(10, 0.01, -24), state(10, 0, 0), through)(
          0.01,
          pose(10, 0),
        ),
      ).x;
    }
    assert.equal(
      closing(false),
      0,
      "a closing root stops at the target within its clamped decay",
    );
    assert.ok(
      nclose(closing(true), bolloOffset(0.01, -24, DECAY, 0.01), ROUNDING),
      "passing through follows the whole decay",
    );
    assert.ok(closing(true) < 0, "passing through crosses the target");
  });
});
