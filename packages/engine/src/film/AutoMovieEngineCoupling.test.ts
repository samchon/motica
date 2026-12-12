import { nclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAttachJob,
  IAutoMovieBeatEndActorState,
  IAutoMovieClip,
  IAutoMovieCompileAttach,
  IAutoMovieConstraintViolation,
  IAutoMovieCoupleObjects,
  IAutoMovieInteractionEvent,
  IAutoMovieMotion,
  IAutoMoviePerformedShot,
  IAutoMoviePose,
  IAutoMovieResolveBeatProps,
  IAutoMovieSceneNode,
  IAutoMovieSkeleton,
  IAutoMovieStagedSet,
  IAutoMovieTransform,
} from "@automovie/interface";

import {
  AutoMovieEngineBeat,
  AutoMovieEngineCoupling,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineSequence,
} from "../index";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { createValidMotion } from "../internal/test/engine/createValidMotion";
import { FILM_MOUNT_WALK } from "../internal/test/engine/FILM_MOUNT_WALK";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import { joint } from "../internal/test/engine/joint";
import { keyframe } from "../internal/test/engine/keyframe";
import { makeMotion } from "../internal/test/engine/makeMotion";
import { makePose } from "../internal/test/engine/makePose";
import {
  performMarkerMotion,
} from "../internal/test/engine/performMarkerMotion";

/**
 * Allow 40 rounded terms at world coordinates within 4 m through FK,
 * composition and interpolation.
 */
const OFFSET_ROUNDING: number = 160 * Number.EPSILON;

function observe(
  clip: IAutoMovieClip,
  seconds: number,
  expected: readonly number[],
): void {
  const { keys, sample } = AutoMovieEngineSequence.prepareSampleClip(clip);
  const point: number[] =
    sample(seconds)[keys.indexOf("node:marker:translation")]!.value;
  assert.ok(
    point.every(
      (v: number, i: number): boolean => Math.abs(v - expected[i]!) <= 1e-9,
    ),
    JSON.stringify({ point, expected }),
  );
}

function attach(
  child: string,
  parent: string,
  start: number = 0,
): IAutoMovieAttachJob {
  return {
    index: 1,
    action: {
      verb: "attachTo",
      actor: child,
      parent,
      bone: "leftHand",
      start,
      duration: "auto",
    },
  };
}

function mount(child: string, parent: string): IAutoMovieStagedSet.IMount {
  return { node: child, binding: { parent, bone: "leftHand" } };
}

function marker(
  clips: readonly IAutoMovieClip[],
  child: string,
  t: number,
): number[] {
  const clip: IAutoMovieClip | undefined = clips.find(
    (c: IAutoMovieClip): boolean =>
      c.tracks.some(
        (tr: IAutoMovieClip["tracks"][number]): boolean =>
          tr.channel.kind === "node" && tr.channel.node === child,
      ),
  );
  assert.ok(clip);
  const { keys, sample } = AutoMovieEngineSequence.prepareSampleClip(clip);
  return sample(t)[keys.indexOf(`node:${child}:translation`)]!.value;
}

function point(actual: readonly number[], expected: readonly number[]): void {
  assert.equal(actual.length, expected.length);
  assert.ok(
    actual.every(
      (v: number, i: number): boolean => Math.abs(v - expected[i]!) <= 1e-9,
    ),
    JSON.stringify({ actual, expected }),
  );
}

describe("AutoMovieEngineCoupling.compileAttach", (): void => {
  /**
   * A child offset composes in the parent's posed bone before world placement.
   *
   * Scenarios:
   *
   * 1. Yawing the parent +90° takes local +X to world −Z, and the authored X quarter
   *    turn composes before the Y quarter turn. Both clip ends agree.
   * 2. A ridden parent's current frame replaces the staged frame at each key.
   * 3. A key count without an exact integer representation refuses before any reader
   *    is called.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios state expected axes and quarter-turn order, a time-varying ridden transform and the refused unrepresentable key count.
   * @evidence contracts/development/testing.md#behavioral-verification The test compiles a real attachment clip, samples translation and rotation at its interval ends and samples a ridden parent twice. It also observes that a refused key count invokes no reader.
   * @evidence contracts/development/testing.md#independent-expectations A positive Y quarter turn maps local +X to world -Z, and multiplying the authored X and Y turns in that order fixes the orientation. The ridden fixture supplies known different parent frames at 0.5 and 1.5 seconds, so using a held parent fails.
   */
  test("a child offset composes in the parent's posed bone before world placement", (): void => {
    const parent: IAutoMovieTransform = {
      translation: { x: 3, y: 0, z: 0 },
      rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const input: IAutoMovieCompileAttach.IProps = {
      child: "lantern",
      bone: "hips",
      offset: {
        position: { x: 1, y: 0, z: 0 },
        rotation: { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
      },
      parentTransform: parent,
      parentSkeleton: createSkeleton(),
      start: 0.5,
      duration: 1,
      fps: 1,
      shotDuration: 2,
    };
    const clip: IAutoMovieClip = AutoMovieEngineCoupling.compileAttach(input);
    function matches(
      values: readonly number[],
      expected: readonly number[],
    ): boolean {
      return (
        values.length === expected.length &&
        values.every((value: number, index: number): boolean =>
          nclose(value, expected[index]!, OFFSET_ROUNDING),
        )
      );
    }
    const { keys, sample } = AutoMovieEngineSequence.prepareSampleClip(clip);
    const translation = keys.indexOf("node:lantern:translation");
    const rotation = keys.indexOf("node:lantern:rotation");
    assert.ok([0.5, 1.5].every((seconds: number): boolean => {
        const channels = sample(seconds);
        return (
          matches(channels[translation]!.value, [3, 1, -1]) &&
          matches(
            channels[rotation]!.value,
            [0.5, 0.5, -0.5, 0.5],
          )
        );
      }), "the bone-local offset is already in the correct world frame at each end");

    const ridden: IAutoMovieClip = AutoMovieEngineCoupling.compileAttach({
      ...input,
      parentTransformAt: (seconds: number): IAutoMovieTransform | null =>
        seconds < 1 ? null : { ...parent, translation: { x: 0, y: 2, z: 0 } },
    });
    const placed = AutoMovieEngineSequence.prepareSampleClip(ridden);
    const lantern = placed.keys.indexOf("node:lantern:translation");
    assert.ok(matches(
        placed.sample(0.5)[lantern]!.value,
        [3, 1, -1],
      ) &&
        matches(
          placed.sample(1.5)[lantern]!.value,
          [0, 3, -1],
        ), "a ridden frame replaces the staged parent only where its reader supplies one");
    assert.ok(throwsError(
        (): IAutoMovieClip =>
          AutoMovieEngineCoupling.compileAttach({
            ...input,
            duration: Number.MAX_SAFE_INTEGER,
            fps: 2,
            parentTransformAt: (): never => {
              throw new Error("the frame callback must not be evaluated");
            },
          }),
        "key count exceeds the safe integer range",
      ), "an unrepresentable key count refuses before reading the parent frame");
  });

  /**
   * Attachment sampling follows staged world placement and the active rest frame.
   *
   * Scenarios:
   *
   * 1. Place the parent a quarter turn from neutral and observe a resting marker in
   *    shot time.
   * 2. Flex the elbow and compare its marker to a rotating forearm, then compare a
   *    raw and clinical shoulder frame.
   * 3. Reject sampling clocks that cannot produce ordered finite keys.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The numbered cases distinguish resting and flexed attachment markers, raw versus clinical frames and malformed sampling clocks.
   * @evidence contracts/development/testing.md#behavioral-verification The test compiles the actual attachment clip and observes its translation and orientation through native sequence sampling. It applies a rest frame override and calls the same owner with invalid duration or rate.
   * @evidence contracts/development/testing.md#independent-expectations The staged quarter turn and flexing elbow determine known marker points, including the raw result [1, 1.4, 2.35] at half a second. A raw and clinical shoulder frame produce distinct expected placements. Invalid clocks cannot yield a finite increasing key sequence.
   */
  test("attachment sampling follows staged world placement and the active rest frame", (): void => {
    const args: IAutoMovieCompileAttach.IProps = {
      child: "marker",
      bone: "leftHand",
      parentSkeleton: createSkeleton(),
      parentTransform: {
        ...IDENTITY_TRANSFORM,
        translation: { x: 1, y: 0, z: 2 },
        rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      },
      start: 0.5,
      duration: 1,
      shotDuration: 3,
    };
    const rest: IAutoMovieClip = AutoMovieEngineCoupling.compileAttach(args);
    assert.equal(rest.duration, args.shotDuration);
    for (const track of rest.tracks) {
      assert.equal(track.times[0], args.start);
      assert.equal(track.times.at(-1), args.start + args.duration);
    }
    observe(rest, args.start, [1, 1.4, 1.25]);
    observe(rest, args.start + args.duration, [1, 1.4, 1.25]);
    const { keys, sample } = AutoMovieEngineSequence.prepareSampleClip(rest);
    const q: number[] =
      sample(args.start)[keys.indexOf("node:marker:rotation")]!.value;
    assert.ok(
      q.every(
        (v: number, i: number): boolean =>
          Math.abs(v - [0, Math.SQRT1_2, 0, Math.SQRT1_2][i]!) < 1e-9,
      ),
    );
    const moving: IAutoMovieClip = AutoMovieEngineCoupling.compileAttach({
      ...args,
      start: 0,
      parentMotion: createValidMotion(),
      jointAxes: AutoMovieEngineHumanoidJointAxes,
      fps: 60,
    });
    const t: number = 2 / 3;
    const radians: number = (120 * t * Math.PI) / 180;
    observe(moving, t, [
      1 - 0.25 * Math.sin(radians),
      1.4,
      1.5 - 0.25 * Math.cos(radians),
    ]);
    const pose: IAutoMoviePose = makePose([
      joint("leftUpperArm", { abduction: 180 }),
    ]);
    const raised: IAutoMovieMotion = makeMotion(
      [keyframe(0, pose), keyframe(1, pose)],
      1,
    );
    const raw: IAutoMovieCompileAttach.IProps = {
      ...args,
      start: 0,
      parentMotion: raised,
      jointAxes: AutoMovieEngineHumanoidJointAxes,
    };
    observe(AutoMovieEngineCoupling.compileAttach(raw), 0.5, [1, 1.4, 2.35]);
    observe(
      AutoMovieEngineCoupling.compileAttach({
        ...raw,
        restFrames: AutoMovieEngineHumanoidRestFrame,
      }),
      0.5,
      [1, 1.95, 1.8],
    );
    assert.throws(
      () => AutoMovieEngineCoupling.compileAttach({ ...args, duration: 0 }),
      /duration/,
    );
    for (const fps of [0, -1])
      assert.throws(() => AutoMovieEngineCoupling.compileAttach({ ...args, fps }), /fps|sample rate/i);
  });
});

describe("AutoMovieEngineCoupling.coupleObjects", (): void => {
  /**
   * Coupled attachments resolve nested, persistent and explicit motion in order.
   *
   * Scenarios:
   *
   * 1. Carry a marker three levels deep and exercise a parent that first follows its
   *    staged position and then a moving rig.
   * 2. Contrast persistent, overridden and absent mounts. Validate cycles, missing
   *    rigs and missing mount bones.
   * 3. Supply clinical rest frames to both an explicit and a persistent hand
   *    attachment.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The numbered cases describe nested followers, delayed parent authority, distinct mount branches and admission of clinical frame inputs.
   * @evidence contracts/development/testing.md#behavioral-verification The test couples prepared motion objects, samples resulting clips and reads reported violations. It varies staged and moving parents, persistent and explicit mounts, cycles and missing geometry.
   * @evidence contracts/development/testing.md#independent-expectations The authored chain and attachment offsets establish the three-level marker position. Staged placement holds until its motion starts. The declared absent rig or mount bone cannot supply a valid attachment target, and the fixture's explicit versus persistent hand options choose their own resting frames.
   */
  test("coupled attachments resolve nested, persistent and explicit motion in order", (): void => {
    const rig: IAutoMovieSkeleton = createSkeleton();
    const nodes: IAutoMovieSceneNode[] = [
      "carrier",
      "middle",
      "top",
      "marker",
    ].map(
      (id: string, index: number): IAutoMovieSceneNode => ({
        id,
        model: id,
        motion: null,
        pose: null,
        transform: {
          ...IDENTITY_TRANSFORM,
          translation: { x: index * 10, y: 0, z: 0 },
        },
      }),
    );
    const base: IAutoMovieCoupleObjects.IProps = {
      scene: { id: "studio", name: null, nodes, cameras: [], lights: [] },
      duration: 2,
      attachments: [],
      mounts: [],
      motions: { carrier: FILM_MOUNT_WALK },
      skeleton: (): IAutoMovieSkeleton => rig,
    };
    const chain: IAutoMovieCoupleObjects.IResult = AutoMovieEngineCoupling.coupleObjects(
      {
        ...base,
        mounts: [mount("top", "middle"), mount("middle", "carrier")],
        attachments: [attach("marker", "top")],
      },
    );
    assert.deepEqual(chain.violations, []);
    assert.equal(chain.clips.length, 3);
    point(marker(chain.clips, "marker", 0), [3 * 0.75, 3 * 1.4, 0]);
    point(marker(chain.clips, "marker", 2), [2 + 3 * 0.75, 3 * 1.4, 0]);
    assert.deepEqual(
      chain.events.map((e: IAutoMovieInteractionEvent): readonly unknown[] => [
        e.kind,
        e.time,
        e.actionIndex,
      ]),
      [
        ["grab", 0, 1],
        ["attach", 0, 1],
        ["detach", 2, 1],
        ["release", 2, 1],
      ],
    );
    const delayed: IAutoMovieCoupleObjects.IResult = AutoMovieEngineCoupling.coupleObjects(
      {
        ...base,
        attachments: [attach("marker", "middle"), attach("middle", "carrier", 1)],
      },
    );
    assert.deepEqual(delayed.violations, []);
    point(marker(delayed.clips, "marker", 0), [10.75, 1.4, 0]);
    point(marker(delayed.clips, "marker", 2), [3.5, 2.8, 0]);
    const fixed: IAutoMovieStagedSet.IMount = mount("marker", "carrier");
    const mounted: IAutoMovieCoupleObjects.IResult = AutoMovieEngineCoupling.coupleObjects(
      {
        ...base,
        mounts: [fixed],
      },
    );
    assert.deepEqual(mounted.events, []);
    point(marker(mounted.clips, "marker", 2), [2.75, 1.4, 0]);
    const override: IAutoMovieCoupleObjects.IResult = AutoMovieEngineCoupling.coupleObjects(
      {
        ...base,
        mounts: [fixed],
        attachments: [attach("marker", "middle")],
      },
    );
    assert.deepEqual(override.violations, []);
    assert.equal(override.clips.length, 1);
    point(marker(override.clips, "marker", 2), [10.75, 1.4, 0]);
    assert.deepEqual(AutoMovieEngineCoupling.coupleObjects(base).clips, []);
    for (const cyclic of [
      { ...base, mounts: [mount("middle", "top"), mount("top", "middle")] },
      {
        ...base,
        attachments: [attach("middle", "top"), attach("top", "middle")],
      },
    ])
      assert.ok(
        AutoMovieEngineCoupling.coupleObjects(cyclic).violations.some(
          (v: IAutoMovieConstraintViolation): boolean =>
            v.expected.includes("cycle"),
        ),
      );
    const broken: IAutoMovieCoupleObjects.IResult = AutoMovieEngineCoupling.coupleObjects(
      {
        ...base,
        mounts: [fixed],
        skeleton: (): null => null,
      },
    );
    assert.ok(
      broken.violations.some((v: IAutoMovieConstraintViolation): boolean =>
        v.expected.includes("rigged"),
      ),
    );
    assert.ok(
      AutoMovieEngineCoupling.coupleObjects({
        ...base,
        mounts: [
          { node: "marker", binding: { parent: "carrier", bone: "rightHand" } },
        ],
      }).violations.some((v: IAutoMovieConstraintViolation): boolean =>
        v.expected.includes("rightHand"),
      ),
    );
    const pose: IAutoMoviePose = makePose([
      joint("leftUpperArm", { abduction: 180 }),
    ]);
    const raised: IAutoMovieMotion = makeMotion(
      [keyframe(0, pose), keyframe(1, pose)],
      1,
    );
    for (const binding of [
      { mounts: [fixed], attachments: [] },
      { mounts: [], attachments: [attach("marker", "carrier")] },
    ]) {
      const clinical: IAutoMovieCoupleObjects.IResult = AutoMovieEngineCoupling.coupleObjects(
        {
          ...base,
          ...binding,
          motions: { carrier: raised },
          jointAxes: () => AutoMovieEngineHumanoidJointAxes,
          restFrames: () => AutoMovieEngineHumanoidRestFrame,
        },
      );
      assert.deepEqual(clinical.violations, []);
      point(marker(clinical.clips, "marker", 0.5), [0.2, 1.95, 0]);
    }
  });

  /**
   * Attachment history switches to the incoming rig on its authored clock.
   *
   * Scenarios:
   *
   * 1. Hand off a marker from a stationary rig to a moving one; determine its final
   *    position and velocity from the later interval.
   * 2. Compare persistent binding and the active history of a rider just before,
   *    exactly at and just after its own start.
   * 3. Submit malformed attachment calls to the public action admission path.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The numbered cases identify follower history before and after a handoff, placement authority at the exact start and malformed attachment input.
   * @evidence contracts/development/testing.md#behavioral-verification The test evaluates and samples a marker attached to consecutive rigs, observing beat-end position and velocity. It compares the incoming rider history at adjacent times and checks invalid stage-action admissions.
   * @evidence contracts/development/testing.md#independent-expectations The first rig is stationary and the second has independently prepared movement, so only the later interval determines the final active trajectory. The rider's known start is the boundary between persistent and active mounted inputs.
   */
  test("attachment history switches to the incoming rig on its authored clock", (): void => {
    const rig: IAutoMovieSkeleton = createSkeleton();
    const nodes: IAutoMovieSceneNode[] = [
      "station",
      "carrier",
      "marker",
      "spare",
    ].map(
      (id: string): IAutoMovieSceneNode => ({
        id,
        model: id,
        motion: null,
        pose: null,
        transform: {
          ...IDENTITY_TRANSFORM,
          translation: { x: id === "station" ? 10 : 0, y: 0, z: 0 },
        },
      }),
    );
    const base: IAutoMovieCoupleObjects.IProps = {
      scene: { id: "studio", name: null, nodes, cameras: [], lights: [] },
      mounts: [],
      attachments: [],
      motions: { carrier: FILM_MOUNT_WALK },
      skeleton: (): IAutoMovieSkeleton => rig,
      duration: 2,
    };
    const jobs: IAutoMovieAttachJob[] = ["station", "carrier"].map(
      (parent: string, index: number): IAutoMovieAttachJob => ({
        index,
        action: {
          verb: "attachTo",
          actor: "marker",
          parent,
          bone: "leftHand",
          start: index,
          duration: 1,
        },
      }),
    );
    const handoff: IAutoMovieCoupleObjects.IResult = AutoMovieEngineCoupling.coupleObjects(
      {
        ...base,
        attachments: jobs,
      },
    );
    assert.deepEqual(handoff.violations, []);
    assert.deepEqual(
      handoff.clips.map((c: IAutoMovieClip): string => c.id),
      ["attach:marker", "attach:marker:2"],
    );
    const boundary: IAutoMovieResolveBeatProps = {
      beat: "calibration",
      scene: base.scene,
      motions: [FILM_MOUNT_WALK],
      shot: {
        id: "take",
        name: null,
        scene: "studio",
        camera: "camera",
        cameraMotion: null,
        objectMotions: handoff.clips,
        performances: [],
        duration: 2,
      },
    };
    function actor(
      input: IAutoMovieResolveBeatProps,
      id: string,
    ): IAutoMovieBeatEndActorState {
      const state: IAutoMovieBeatEndActorState | undefined = AutoMovieEngineBeat.resolveBeatSnapshot(
        input,
        2,
      ).actors.find((a: IAutoMovieBeatEndActorState): boolean => a.node === id);
      assert.ok(state);
      return state;
    }
    for (const clips of [
      handoff.clips,
      handoff.clips.map(
        (c: IAutoMovieClip, index: number): IAutoMovieClip => ({
          ...c,
          id: String(index),
        }),
      ),
    ]) {
      const end: IAutoMovieBeatEndActorState = actor(
        { ...boundary, shot: { ...boundary.shot, objectMotions: clips } },
        "marker",
      );
      assert.ok(
        vclose(end.transform.translation, { x: 2.75, y: 1.4, z: 0 }, 1e-9),
      );
      assert.ok(end.rootVelocity && Math.abs(end.rootVelocity.x - 1) <= 1e-9);
      assert.equal(end.mount, null);
    }
    assert.deepEqual(actor(boundary, "spare").transform.translation, {
      x: 0,
      y: 0,
      z: 0,
    });
    const binding: IAutoMovieCoupleObjects.IProps["mounts"] = [
      { node: "marker", binding: { parent: "carrier", bone: "leftHand" } },
    ];
    const mounted: IAutoMovieCoupleObjects.IResult = AutoMovieEngineCoupling.coupleObjects(
      {
        ...base,
        mounts: binding,
      },
    );
    const offsets: ReadonlyArray<[number, number]> = [
      [2, 0],
      [3, 0],
      [1.995, 1],
    ];
    for (const [startOffset, velocity] of offsets) {
      const state: IAutoMovieBeatEndActorState = actor(
        {
          ...boundary,
          mounts: binding,
          shot: {
            ...boundary.shot,
            objectMotions: mounted.clips,
            performances: [
              { node: "marker", motion: FILM_MOUNT_WALK.id, startOffset },
            ],
          },
        },
        "marker",
      );
      assert.deepEqual(state.mount, binding[0]!.binding);
      assert.ok(
        state.rootVelocity &&
          Math.abs(state.rootVelocity.x - velocity) <= 1e-9 &&
          state.rootVelocity.y === 0 &&
          state.rootVelocity.z === 0,
      );
    }
    const valid: IAutoMovieAttachJob["action"] = {
      verb: "attachTo",
      actor: "tag",
      parent: "keeper",
      bone: "leftHand",
      start: 0,
      duration: "auto",
    };
    function rejects(
      change: Partial<IAutoMovieAttachJob["action"]>,
      field: string,
    ): void {
      const out: IAutoMoviePerformedShot = performMarkerMotion([], [], [], {
        ...valid,
        ...change,
      });
      assert.ok(
        !out.success &&
          out.errors.some((v: IAutoMovieConstraintViolation): boolean =>
            v.path.includes(field),
          ),
        JSON.stringify(out.success ? [] : out.errors),
      );
    }
    rejects({ parent: "absent" }, "parent");
    rejects({ actor: "keeper", parent: "tag" }, "parent");
    rejects({ bone: "rightHand" }, "bone");
    rejects({ actor: "keeper" }, "actor");
    rejects({ start: 2 }, "duration");
  });
});
