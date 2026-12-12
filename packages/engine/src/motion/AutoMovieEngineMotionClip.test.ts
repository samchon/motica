import { nclose, qclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieClip,
  IAutoMovieJointPose,
  IAutoMovieKeyframe,
  IAutoMovieModel,
  IAutoMovieMotion,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionKeyTolerance,
  IAutoMovieMotionPose,
  IAutoMovieMotionToClip,
  IAutoMovieNode,
  IAutoMoviePose,
  IAutoMoviePropSpec,
  IAutoMovieQuaternion,
  IAutoMovieScene,
  IAutoMovieSkeleton,
  IAutoMovieTrack,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineBeat,
  AutoMovieEngineEntity,
  AutoMovieEngineGate,
  AutoMovieEngineKinematics,
  AutoMovieEngineMatrix4,
  AutoMovieEngineMotionClip as MotionClip,
  AutoMovieEngineMotionClip,
  AutoMovieEngineMotionRootNodeId,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineResolve,
  AutoMovieEngineSequence,
  AutoMovieEngineStage,
} from "../index";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { bakeTimes } from "../internal/test/engine/bakeTimes";
import { createModel } from "../internal/test/engine/createModel";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import {
  importedNodeMotionTestClip as clip,
} from "../internal/test/engine/importedNodeMotionTestClip";
import {
  importedNodeMotionTestRestRelativeInput,
} from "../internal/test/engine/importedNodeMotionTestRestRelativeInput";
import {
  importedNodeMotionTestRotation as rotation,
} from "../internal/test/engine/importedNodeMotionTestRotation";
import {
  importedNodeMotionTestSkeleton as skeleton,
} from "../internal/test/engine/importedNodeMotionTestSkeleton";
import { joint } from "../internal/test/engine/joint";
import { keyframe } from "../internal/test/engine/keyframe";
import { makeMotion } from "../internal/test/engine/makeMotion";
import { makePose } from "../internal/test/engine/makePose";
import { makeScriptWrite } from "../internal/test/engine/makeScriptWrite";
import { makeStagingWrite } from "../internal/test/engine/makeStagingWrite";
import { test12ValuesClose } from "../internal/test/engine/test12ValuesClose";

describe("AutoMovieEngineMotionClip.extractRoot", () => {
  const clip: IAutoMovieClip = {
    id: "walk",
    name: null,
    duration: 1,
    loop: "none",
    tracks: [
      {
        channel: { kind: "node", node: "hip", path: "translation" },
        times: [0, 1],
        values: [1, 2, 0, 3, 4, 0],
        interpolation: "linear",
      },
      {
        channel: { kind: "node", node: "hip", path: "rotation" },
        times: [0, 1],
        values: [0, 0, 0, 1, 0, Math.SQRT1_2, 0, Math.SQRT1_2],
        interpolation: "linear",
      },
      {
        channel: { kind: "node", node: "prop", path: "scale" },
        times: [0],
        values: [1, 1, 1],
        interpolation: "step",
      },
    ],
  };

  test("extracts horizontal travel and yaw while keeping the vertical key", () => {
    const result = MotionClip.extractRoot({ clip, node: "hip" });
    assert.ok(result.success);
    const { travel, clip: residual } = result.value;
    const translation = residual.tracks.find(
      ({ channel }) => channel.kind === "node" && channel.path === "translation",
    )!;
    // Removing the world X travel leaves the offset, which inverse yaw turns toward Z.
    assert.ok(Math.abs(translation.values[3]!) <= 1e-9);
    assert.equal(translation.values[4], 4);
    assert.ok(Math.abs(translation.values[5]! - 1) <= 1e-9);
    assert.equal(travel.position.x, 2);
    assert.ok(Math.abs(travel.rotation.y - Math.SQRT1_2) <= 1e-9);
  });

  test("distinguishes an absent node from a node with no motion tracks", () => {
    for (const [node, type] of [["absent", "node"], ["prop", "track"]] as const) {
      const result = MotionClip.extractRoot({ clip, node });
      assert.equal(result.success, false);
      assert.ok(!result.success);
      assert.equal(result.errors[0]!.cause, type);
    }
  });
});

/** Rounding of the test's own angle and distance arithmetic. */
const ROUNDING: number = 1e-9;

/** Hips at 1 m with a spine 0.5 m above. */
const SKELETON: IAutoMovieSkeleton = {
  id: "rig",
  bones: [
    {
      bone: "hips",
      parent: null,
      rest: {
        translation: { x: 0, y: 1, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      constraint: null,
    },
    {
      bone: "spine",
      parent: "hips",
      rest: {
        translation: { x: 0, y: 0.5, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      constraint: null,
    },
  ],
};

/** One keyframe of the spine and the root. */
function key(
  time: number,
  spine: Omit<IAutoMovieJointPose, "bone">,
  root: IAutoMovieVector3,
  easing: IAutoMovieKeyframe["easing"],
): IAutoMovieKeyframe {
  return {
    time,
    pose: {
      skeleton: SKELETON.id,
      root: {
        translation: root,
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      joints: [{ bone: "spine", ...spine }],
    },
    expression: null,
    easing,
    bezier: null,
  };
}

/** A motion from its keyframes. */
function motion(id: string, keyframes: IAutoMovieKeyframe[]): IAutoMovieMotion {
  return { id, skeleton: SKELETON.id, duration: 1, loop: "none", keyframes };
}

/**
 * A spine that swings out about three clinical axes at once and back at
 * constant clinical rates, which is a curved path among rotations, with a
 * branch keyframe at 0.3 s, off the 24 Hz grid, and a root that travels along X
 * and turns through Z there.
 */
const CURVE: IAutoMovieMotion = motion("curve", [
  key(
    0,
    { flexion: 0, abduction: 0, twist: 0 },
    { x: 0, y: 0, z: 0 },
    "linear",
  ),
  key(
    0.3,
    { flexion: 60, abduction: 30, twist: 40 },
    { x: 0.5, y: 0, z: 0.2 },
    "linear",
  ),
  key(
    1,
    { flexion: 0, abduction: 0, twist: 0 },
    { x: 1, y: 0, z: 0 },
    "linear",
  ),
]);

/** A held pose. */
const HOLD: IAutoMovieMotion = motion("hold", [
  key(
    0,
    { flexion: 20, abduction: 5, twist: 0 },
    { x: 0.2, y: 0, z: 0 },
    "linear",
  ),
  key(
    1,
    { flexion: 20, abduction: 5, twist: 0 },
    { x: 0.2, y: 0, z: 0 },
    "linear",
  ),
]);

/** The uniform 24 Hz bake grid of a one-second clip. */
const BAKE: number[] = Array.from({ length: 25 }, (_, i): number => i / 24);

/** The reference grid of a reduced bake of CURVE: the bake grid plus 0.3 s. */
const REFERENCE: number[] = [...BAKE, 0.3].sort(
  (left: number, right: number): number => left - right,
);

/** Bake a motion with an optional bound. */
function bake(
  source: IAutoMovieMotion,
  tolerance?: IAutoMovieMotionKeyTolerance,
): IAutoMovieClip {
  return AutoMovieEngineMotionClip.motionToClip({
    motion: source,
    skeleton: SKELETON,
    ...(tolerance === undefined ? {} : { tolerance }),
  }).clip;
}

/** One track of a baked clip. */
function track(
  clip: IAutoMovieClip,
  node: string,
  path: "rotation" | "translation",
): IAutoMovieTrack {
  return clip.tracks.find(
    (entry: IAutoMovieTrack): boolean =>
      entry.channel.kind === "node" &&
      entry.channel.node === node &&
      entry.channel.path === path,
  )!;
}

/** The shortest angle between two rotations, degrees, accurate near zero. */
function degrees(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): number {
  // a * conjugate(b): its vector part's length and its scalar give the half
  // angle without the cancellation an arccosine of the dot product has.
  const w: number = a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;
  const x: number = -a.w * b.x + a.x * b.w - a.y * b.z + a.z * b.y;
  const y: number = -a.w * b.y + a.y * b.w - a.z * b.x + a.x * b.z;
  const z: number = -a.w * b.z + a.z * b.w - a.x * b.y + a.y * b.x;
  return (2 * Math.atan2(Math.hypot(x, y, z), Math.abs(w)) * 180) / Math.PI;
}

/** XYZW numbers as a quaternion. */
function quaternion(values: readonly number[]): IAutoMovieQuaternion {
  return { x: values[0]!, y: values[1]!, z: values[2]!, w: values[3]! };
}

/** Prepare the source spine's local rotation and root at clip seconds. */
function prepareReference(): (time: number) => IReference {
  const samplePose = AutoMovieEngineMotionSampling.prepareSamplePose(CURVE);
  const resolvePose = AutoMovieEngineKinematics.prepareResolvePose(
    SKELETON,
    undefined,
    undefined,
    undefined,
    ["spine"],
  );
  return (time: number): IReference => {
    const pose: IAutoMoviePose = samplePose(time);
    return {
      spine: resolvePose(pose)[0]!.localRotation,
      root: pose.root!.translation,
    };
  };
}

interface IReference {
  spine: IAutoMovieQuaternion;
  root: IAutoMovieVector3;
}

/** Whether a reduced CURVE bake plays within its bound at every grid sample. */
function within(
  clip: IAutoMovieClip,
  tolerance: IAutoMovieMotionKeyTolerance,
  reference: (time: number) => IReference,
): boolean {
  const playback = AutoMovieEngineSequence.prepareSampleClip(clip);
  const rootIndex: number = playback.keys.indexOf(
    `node:${AutoMovieEngineMotionRootNodeId}:translation`,
  );
  const spineIndex: number = playback.keys.indexOf("node:spine:rotation");
  return REFERENCE.every((time: number): boolean => {
    const expected: IReference = reference(time);
    const channels = playback.sample(time);
    const root: number[] = channels[rootIndex]!.value;
    return (
      degrees(quaternion(channels[spineIndex]!.value), expected.spine) <=
        tolerance.rotation + ROUNDING &&
      Math.hypot(
        root[0]! - expected.root.x,
        root[1]! - expected.root.y,
        root[2]! - expected.root.z,
      ) <=
        tolerance.translation + ROUNDING
    );
  });
}

/** Whether every track keeps the ends and the branch keyframe. */
function branched(clip: IAutoMovieClip): boolean {
  return clip.tracks.every((entry: IAutoMovieTrack): boolean =>
    [0, 0.3, 1].every((time: number): boolean => entry.times.includes(time)),
  );
}

/**
 * The largest angle, degrees, by which an interior grid sample of the spine
 * other than the branch leaves the slerp of its two neighbours: what a test of
 * neighbouring keys alone would compare inside one branch segment.
 */
function neighbourDeviation(reference: (time: number) => IReference): number {
  const spine: IAutoMovieQuaternion[] = REFERENCE.map(
    (time: number): IAutoMovieQuaternion => reference(time).spine,
  );
  let largest: number = 0;
  for (let index: number = 1; index + 1 < REFERENCE.length; ++index) {
    if (REFERENCE[index] === 0.3) continue;
    const left: number = REFERENCE[index - 1]!;
    const u: number =
      (REFERENCE[index]! - left) / (REFERENCE[index + 1]! - left);
    largest = Math.max(
      largest,
      degrees(
        AutoMovieEngineQuaternion.prepareSlerp(
          spine[index - 1]!,
          spine[index + 1]!,
        )(u),
        spine[index]!,
      ),
    );
  }
  return largest;
}

type LoweringInput = Parameters<
  typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
>[0];

function lower(
  change: Partial<LoweringInput>,
): ReturnType<
  typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
> {
  return AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion({
    clip: clip(),
    sourceSkeleton: skeleton(),
    mapping,
    motionId: "native-clinical",
    ...change,
  });
}

const mapping: Parameters<
  typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
>[0]["mapping"] = [
  { node: "spine-node", bone: "spine" as const },
  { node: "pelvis-node", bone: "hips" as const },
];

describe("AutoMovieEngineMotionClip.entityPlanToClip", (): void => {
  /**
   * A turning cart steers its front-left knuckle while the hub it carries
   * spins. The declared joint ids scope under the placed cart, and both local
   * frames reproduce the posed wheel at two authored shot keys.
   *
   * The model is a one-box body with a `wheel` steering articulation and a
   * `knob` spin articulation riding it and driving the tire part, the
   * structure a road vehicle's front wheel declares. The plan is a closed-form
   * turn: the root advances and yaws while the knuckle steers 10 degrees and
   * the hub spins 100 degrees per second.
   */
  test("a turning cart's front-left hub spins under its steered knuckle", (): void => {
    const body = createModel(null);
    const hubFrame = {
      translation: { x: 0.7, y: 0.3, z: 1.2 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const model: IAutoMovieModel = {
      ...body,
      id: "cart",
      parts: [
        ...body.parts,
        {
          id: "tire-mesh",
          name: "tire",
          geometry: {
            type: "primitive",
            shape: { type: "box", width: 0.2, height: 0.6, depth: 0.6 },
          },
          material: "mat-1",
          attachedBone: null,
          transform: null,
        },
      ],
      affordances: [
        {
          id: "frontLeftWheel",
          kind: "wheel",
          frame: hubFrame,
          extent: null,
          travel: 35,
        },
        {
          id: "frontLeftSpin",
          kind: "knob",
          frame: {
            ...hubFrame,
            rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
          },
          extent: null,
          travel: 360,
          parts: ["tire-mesh"],
          rides: "frontLeftWheel",
        },
      ],
    };
    const entity = AutoMovieEngineEntity.fromModel(model);
    const yaw = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });

    const links: IAutoMovieMotionToClip.IEntityLinkBinding[] = [
      {
        link: "frontLeftWheel",
        node: joint("knuckle", "frontLeftWheel", null, null),
      },
      {
        link: "frontLeftSpin",
        node: joint("tire", "frontLeftSpin", "knuckle", "tire-mesh"),
      },
    ];
    function joint(
      id: string,
      link: string,
      parent: string | null,
      mesh: string | null,
    ): IAutoMovieNode {
      return {
        id,
        parent,
        name: null,
        kind: "group",
        mesh,
        camera: null,
        light: null,
        skin: null,
        transform: entity.rig.bones.find((bone) => bone.bone === link)!.rest,
      };
    }

    const clock: number[] = [1.125, 2.75];
    const plan: IAutoMovieMotionEntityPlan = {
      entity,
      start: 0,
      end: 3,
      pose: (seconds: number): IAutoMovieMotionPose => {
        const t: number = Math.min(3, Math.max(0, seconds));
        return {
          root: {
            position: { x: 12 + 2 * t, y: 0, z: -8 + t },
            rotation: yaw(33 + 10 * t),
          },
          links: {},
          travels: { frontLeftWheel: 10 * t, frontLeftSpin: 100 * t },
        };
      },
      rate: () => null,
      cycles: [],
      instants: clock.map((time) => ({ name: "wheel-check", time })),
    };
    const base: IAutoMovieMotionToClip.IEntityProps = {
      id: "cart-turn",
      node: "street/cart",
      plan,
      window: { start: 0.125, end: plan.end },
      sampleRate: null,
    };
    const articulated: IAutoMovieMotionToClip.IEntityArticulatedProps = {
      ...base,
      plan,
      links,
    };
    const clip = AutoMovieEngineMotionClip.entityPlanToClip(articulated);
    assert.deepEqual(clip.tracks.slice(0, 2), AutoMovieEngineMotionClip.entityPlanToClip(base).tracks, "opt-in bindings keep the root tracks");
    assert.deepEqual(clip.tracks.slice(2).map(({ channel }) => channel), [
        { kind: "node", node: "street/cart/knuckle", path: "translation" },
        { kind: "node", node: "street/cart/knuckle", path: "rotation" },
        { kind: "node", node: "street/cart/tire", path: "translation" },
        { kind: "node", node: "street/cart/tire", path: "rotation" },
      ], "only the named wheel chain adds channels");

    const spec: IAutoMoviePropSpec = {
      node: model.id,
      model,
      articulation: {
        nodes: links.map(({ node }) => node),
        profile: {
          id: "cart-wheel",
          name: "Cart wheel",
          drivers: [],
          limits: [],
        },
        binding: { profile: "cart-wheel", boneMap: {} },
      },
    };
    const scene: IAutoMovieScene = {
      id: "street",
      name: null,
      cameras: [],
      lights: [],
      nodes: [
        {
          id: base.node,
          model: model.id,
          transform: IDENTITY_TRANSFORM,
          motion: null,
          pose: null,
        },
      ],
    };
    assert.deepEqual(AutoMovieEngineGate.gateAuthoredObjectMotions({
        scene,
        props: [spec],
        clips: [clip],
        baked: [],
        performed: new Set(),
        duration: clip.duration,
        path: "$input.objectMotions",
      }), [], "the film gate admits the two scoped prop nodes");
    const nodes: IAutoMovieNode[] = AutoMovieEngineResolve.sceneToNodes({
      scene,
      props: { [model.id]: spec },
    });
    const rig = AutoMovieEngineEntity.prepare(entity);
    const readFrame = AutoMovieEngineResolve.prepareResolveFrame({
      nodes,
      clip: [clip],
      limits: [],
    });
    for (const filmSeconds of clock) {
      const pose = plan.pose(filmSeconds);
      const expected = rig.pose(pose).links;
      const frame = readFrame(filmSeconds - base.window!.start);
      for (const { link, node } of links) {
        const actual = AutoMovieEngineMatrix4.decompose(
          frame.world.get(`${base.node}/${node.id}`)!,
        );
        assert.ok(vclose(actual.position, expected[link]!.position, 1e-9) &&
            qclose(actual.rotation, expected[link]!.rotation, 1e-9), `native ${link} at film ${filmSeconds}`);
      }
    }
    assert.ok(!qclose(
        rig.pose(plan.pose(clock[0]!)).links.frontLeftSpin!.rotation,
        rig.pose(plan.pose(clock[1]!)).links.frontLeftSpin!.rotation,
        1e-9,
      ), "the wheel physically turns between the two oracle keys");

    const distant: IAutoMovieMotionEntityPlan = {
      ...plan,
      pose: (seconds: number): IAutoMovieMotionPose => {
        const pose = plan.pose(seconds);
        return {
          ...pose,
          root: {
            ...pose.root,
            position: { ...pose.root.position, x: 1e16 + pose.root.position.x },
          },
        };
      },
    };
    assert.deepEqual(AutoMovieEngineMotionClip.entityPlanToClip({
        ...articulated,
        plan: distant,
      }).tracks.slice(2), clip.tracks.slice(2), "distant placement keeps the same local joint keys");
    for (const invalid of [
      [{ ...links[0]!, link: "missingWheel" }],
      [links[0]!, { ...links[0]!, node: { ...links[0]!.node, id: "repeat" } }],
      [links[1]!],
    ])
      assert.throws(() =>
          AutoMovieEngineMotionClip.entityPlanToClip({
            ...articulated,
            links: invalid,
          }), "a binding needs a unique rig link and its declared parent");
  });

  /**
   * An entity starts a quarter-second into the shot, reaches a named turn, and
   * holds its last placement. Two names at one instant share one clip key. An
   * unbounded plan can also use only its exact instants in a bounded shot.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios specify when the node takes authority and how physical event times reach playback.
   * @evidence contracts/development/testing.md#behavioral-verification Bakes the typed pose reader and samples its node through the production object-motion reader.
   * @evidence contracts/development/testing.md#independent-expectations The expected shot keys subtract the film origin from the half-second grid, boundaries and authored instants.
   */
  test("an entity starts a quarter-second into the shot, reaches a named turn, and holds its last placement", (): void => {
    const sampled: number[] = [];
    const plan: IAutoMovieMotionToClip.IEntityProps["plan"] = {
      start: 10.25,
      end: 11.375,
      instants: [
        { name: "prior", time: 10 },
        { name: "station", time: 10.5 },
        { name: "turn", time: 11.125 },
        { name: "cue", time: 11.125 },
        { name: "later", time: 12 },
      ],
      pose: (seconds: number): IAutoMovieMotionPose => {
        sampled.push(seconds);
        return {
          root: {
            position: { x: seconds - 10, y: -2, z: 3 },
            rotation:
              seconds < 11.125
                ? { x: 0, y: 0, z: 0, w: 1 }
                : { x: 0, y: 1, z: 0, w: 0 },
          },
          links: {},
          travels: {},
        };
      },
    };
    const clip: IAutoMovieClip = AutoMovieEngineMotionClip.entityPlanToClip({
      id: "car-trip",
      node: "car",
      plan,
      window: { start: 10, end: 11.5 },
      sampleRate: 2,
    });
    assert.deepEqual(sampled, [10.25, 10.5, 10.75, 11.125, 11.25, 11.375], "one sample per exact film key");
    assert.deepEqual(clip.tracks.map((track) => track.times), [
        [0.25, 0.5, 0.75, 1.125, 1.25, 1.375],
        [0.25, 0.5, 0.75, 1.125, 1.25, 1.375],
      ], "both root channels use shot-local keys");
    assert.equal(clip.duration, 1.5, "the clip spans the shot");
    const read = AutoMovieEngineBeat.prepareBakedTransformFromClipsAt(
      [clip],
      "car",
    );
    assert.equal(read(0.125), null, "the node has no authority before its first key");
    assert.deepEqual(read(1.125), {
        translation: { x: 1.125, y: -2, z: 3 },
        rotation: { x: 0, y: 1, z: 0, w: 0 },
        scale: { x: 1, y: 1, z: 1 },
      }, "exact event placement plays at the shot cue");
    assert.equal(read(1.5)
        ?.translation.x, 1.375, "the final placement holds");

    const unbounded: typeof plan = { ...plan, end: Infinity };
    const exact: IAutoMovieClip = AutoMovieEngineMotionClip.entityPlanToClip({
      id: "station-trip",
      node: "car",
      plan: unbounded,
      window: { start: 10.375, end: 11.125 },
      sampleRate: null,
    });
    assert.deepEqual(exact.tracks[0]!.times, [0, 0.125, 0.75], "exact-only keys inside a bounded shot");
    assert.throws(() => {
      AutoMovieEngineMotionClip.entityPlanToClip({
        id: "unbounded",
        node: "car",
        plan: unbounded,
      });
    }, "an unbounded plan needs a shot window");
  });
});

describe("AutoMovieEngineMotionClip.motionToClip", (): void => {
  /**
   * `motionToClip` with a tolerance keeps per track only the bake samples its
   * playback needs to stay within the bound of the clinical source at every grid
   * sample, always with the ends and the motion's keyframe times; without one it
   * bakes every sample as before.
   *
   * Scenarios:
   *
   * 1. Without a tolerance every track keeps the uniform 24 Hz grid and no keyframe
   *    time is added.
   * 2. A held pose under a tolerance keeps only the two end keys.
   * 3. The curved motion under a 1 degree and 1 mm bound keeps the ends and the 0.3
   *    s branch keyframe, fewer keys than the grid, and plays within the bound at
   *    every grid sample.
   * 4. Each interior 24 Hz sample is within that bound of its neighbours' slerp, so
   *    a neighbour test would keep only the branch knots, yet the global
   *    selection keeps more spine keys because the chord between branch knots
   *    leaves the bound.
   * 5. A tighter 0.05 degree and 0.1 mm bound keeps at least as many keys on every
   *    track and holds as well.
   */
  test("`motionToClip` with a tolerance keeps per track only the bake samples its playback needs to stay within the bound of the clinical source at every grid sample, always with the ends and the motion's keyframe times", (): void => {
    const reference = prepareReference();
    const uniform: IAutoMovieClip = bake(CURVE);
    assert.deepEqual(uniform.tracks.map((entry: IAutoMovieTrack): number[] => entry.times), uniform.tracks.map((): number[] => BAKE), "without a tolerance every track keeps the uniform grid");

    const tight: IAutoMovieMotionKeyTolerance = {
      rotation: 1,
      translation: 1e-3,
    };
    const held: IAutoMovieClip = bake(HOLD, tight);
    assert.deepEqual(held.tracks.map((entry: IAutoMovieTrack): number[] => entry.times), held.tracks.map((): number[] => [0, 1]), "a held pose keeps only its ends");

    const reduced: IAutoMovieClip = bake(CURVE, tight);
    assert.ok(branched(reduced), "a curved motion keeps its ends and branch keyframe");
    assert.ok(reduced.tracks.every(
        (entry: IAutoMovieTrack): boolean =>
          entry.times.length < REFERENCE.length,
      ), "a curved motion keeps fewer keys than its grid");
    assert.ok(within(reduced, tight, reference), "a curved motion plays within its bound at every grid sample");
    assert.ok(neighbourDeviation(reference) <= tight.rotation &&
        track(reduced, "spine", "rotation").times.length > 3, "the global bound keeps keys a neighbour test would remove");

    const tighter: IAutoMovieMotionKeyTolerance = {
      rotation: 0.05,
      translation: 1e-4,
    };
    const finer: IAutoMovieClip = bake(CURVE, tighter);
    assert.ok(finer.tracks.every(
        (entry: IAutoMovieTrack, index: number): boolean =>
          entry.times.length >= reduced.tracks[index]!.times.length,
      ) && within(finer, tighter, reference), "a tighter bound keeps at least as many keys and holds");
  });

  /**
   * Per-actor clip prefixes resolve the same displayed bone frames as clinical FK
   * through a shorter clip's final hold.
   *
   * Scenarios:
   *
   * 1. Two performers execute elbow clips of different lengths, sharing one
   *    endpoint-inclusive playback clock.
   * 2. Each placed bone agrees between graph and clinical resolution; the
   *    performers' hips remain distinct.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Resolves authored clinical poses and reads independently lowered node matrices.
   * @evidence contracts/development/testing.md#independent-expectations Actor placement multiplies the specialized bone transform and the shorter clip holds at its endpoint.
   * @evidence contracts/development/common.md#meaningful-documentation Two performers with different clip lengths share the endpoint-inclusive clock. Bone transforms agree between graph and clinical resolution, with independent hip placements.
   */
  test("per-actor clip prefixes resolve the same displayed bone frames as clinical FK through a shorter clip's final hold", (): void => {
    const staged = AutoMovieEngineStage.stageScene(
      makeScriptWrite(),
      makeStagingWrite(),
    );
    if (!staged.success) throw new Error("stage admission failed");
    assert.ok(staged.value !== null);
    const skeleton = createSkeleton(),
      model = createModel(skeleton);
    const nodes = AutoMovieEngineResolve.sceneToNodes({
      scene: staged.value.scene,
      models: {
        stickman: { ...model, id: "stickman" },
        knightB: { ...model, id: "knightB" },
      },
    });
    function move(seconds: number): IAutoMovieMotion {
      return makeMotion(
        [
          keyframe(0, makePose([joint("leftLowerArm", { flexion: 0 })])),
          keyframe(seconds, makePose([joint("leftLowerArm", { flexion: 40 })])),
        ],
        seconds,
      );
    }
    const players = [
      ["knightA", move(1)],
      ["knightB", move(2)],
    ] as const;
    const clip: IAutoMovieClip = {
      id: "two-performers",
      name: null,
      duration: 2,
      loop: "none",
      tracks: players.flatMap(
        ([actor, motion]) =>
          AutoMovieEngineMotionClip.motionToClip({
            motion,
            skeleton,
            nodePrefix: actor + "/",
          }).clip.tracks,
      ),
    };
    const times = bakeTimes(clip.duration);
    const resolveFrame = AutoMovieEngineResolve.prepareResolveFrame({
      nodes,
      clip,
      limits: [],
    });
    const resolvePose = AutoMovieEngineKinematics.prepareResolvePose(skeleton);
    const readers = players.map(([actor, motion]) => {
      const placement = staged.value.scene.nodes.find((node) => node.id === actor)!
        .transform;
      return {
        actor,
        sample: AutoMovieEngineMotionSampling.prepareSampleMotion(motion),
        root: AutoMovieEngineMatrix4.compose(
          placement.translation,
          placement.rotation,
          placement.scale,
        ),
      };
    });
    assert.equal(times.at(-1), 2, "endpoint included");
    for (const seconds of times) {
      const world = resolveFrame(seconds).world;
      for (const { actor, sample, root } of readers) {
        for (const joint of resolvePose(sample(seconds).pose)) {
          const actual = world.get(actor + "/" + joint.bone)!;
          const expected = AutoMovieEngineMatrix4.multiply(
            root,
            AutoMovieEngineMatrix4.compose(
              joint.worldPosition,
              joint.worldRotation,
              {
                x: 1,
                y: 1,
                z: 1,
              },
            ),
          );
          assert.ok(vclose(
              AutoMovieEngineMatrix4.position(actual),
              AutoMovieEngineMatrix4.position(expected),
              1e-6,
            ) &&
              qclose(
                AutoMovieEngineMatrix4.decompose(actual).rotation,
                AutoMovieEngineMatrix4.decompose(expected).rotation,
                1e-6,
              ), "bone frame " + actor + "/" + joint.bone);
        }
      }
      assert.ok(!vclose(
          AutoMovieEngineMatrix4.position(world.get("knightA/hips")!),
          AutoMovieEngineMatrix4.position(world.get("knightB/hips")!),
          1e-6,
        ), "distinct actor prefixes");
    }
  });
});

describe("AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion", (): void => {
  /**
   * Imported node tracks lower at authored times with no semantic inference.
   *
   * Scenarios:
   *
   * 1. A mapped clip lowers the authored key-time union, root translation, joint
   *    rotation, and interpolation while mapping order leaves the result stable.
   * 2. Missing, duplicate, unmapped, unsupported, ambiguous, corrupt, or
   *    insufficient source facts are refused at the precise lowering boundary.
   * 3. Optional root translation and explicit joint-axis and rest-frame
   *    characterization retain their declared absence or supplied basis.
   * 4. Absolute imported transforms are normalized against the source rest pose
   *    rather than copied as clinical angles.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls actual imported-node lowering at authored key times, observing the sorted time union, root/rest-relative clinical values, mapping-order stability, optional root absence and named admission refusals.
   * @evidence contracts/development/testing.md#independent-expectations Literal translations, a spine quarter turn and authored rest offsets determine expected key results independently. Whole numeric records use the existing shape-preserving zero-tolerance comparator; 90-degree clinical inversion keeps its original nclose tolerance. Matching key outputs does not prove lossless inter-key quaternion-versus-clinical interpolation.
   * @evidence contracts/development/common.md#meaningful-documentation Mapped joints, root translation, key-time union and source rest frames exercise lowering. Unsupported, missing, ambiguous or corrupt mappings and transforms exercise refusals.
   */
  test("imported node tracks lower at authored times with no semantic inference", (): void => {
    const motion: ReturnType<
      typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
    > = lower({});
    assert.ok(test12ValuesClose(
        {
          id: motion.id,
          skeleton: motion.skeleton,
          times: motion.keyframes.map(
            (keyframe: IAutoMovieKeyframe): number => keyframe.time,
          ),
          rootX: motion.keyframes[1]!.pose.root?.translation.x,
          spineFlexion: nclose(
            motion.keyframes[1]!.pose.joints.find(
              (joint: IAutoMovieJointPose): boolean => joint.bone === "spine",
            )!.flexion!,
            90,
          ),
          easing: motion.keyframes.map(
            (keyframe: IAutoMovieKeyframe): IAutoMovieKeyframe["easing"] =>
              keyframe.easing,
          ),
        },
        {
          id: "native-clinical",
          skeleton: "source-rig",
          times: [0, 0.5, 1],
          rootX: 1,
          spineFlexion: true,
          easing: ["linear", "linear", "linear"],
        },
      ), "the authored key-time union becomes clinical source motion");

    const reordered: ReturnType<
      typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
    > = lower({ mapping: [...mapping].reverse() });
    assert.ok(test12ValuesClose(reordered, motion), "mapping input order does not change canonical joint output");

    assert.deepEqual({
        missing: throwsError(
          (): ReturnType<
            typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
          > =>
            lower({
              clip: { ...clip(), tracks: clip().tracks.slice(0, 2) },
            }),
          "has no rotation channel",
        ),
        duplicate: throwsError((): void => {
          const source: IAutoMovieClip = clip();
          source.tracks.push({ ...source.tracks[1]! });
          lower({
            clip: source,
          });
        }, "repeats channel"),
        unmapped: throwsError(
          (): ReturnType<
            typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
          > => lower({ mapping: mapping.slice(1) }),
          "no explicit bone mapping",
        ),
      }, { missing: true, duplicate: true, unmapped: true }, "missing, duplicate, and unmapped channels are refused");

    assert.deepEqual({
        mixedCubic: throwsError((): void => {
          const source: IAutoMovieClip = clip();
          source.tracks[2] = {
            ...source.tracks[2]!,
            interpolation: "cubicspline",
          };
          lower({
            clip: source,
          });
        }, "different interpolation"),
        mixed: throwsError((): void => {
          const source: IAutoMovieClip = clip();
          source.tracks[0] = { ...source.tracks[0]!, interpolation: "step" };
          lower({
            clip: source,
          });
        }, "different interpolation"),
        nonunit: throwsError((): void => {
          const source: IAutoMovieClip = clip();
          source.tracks[2]!.values.splice(0, 4, 0, 0, 0, 2);
          lower({
            clip: source,
          });
        }, "unit length"),
      }, { mixedCubic: true, mixed: true, nonunit: true }, "mixed interpolation and corrupt quaternions are refused");

    assert.deepEqual({
        repeatedBone: throwsError(
          (): ReturnType<
            typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
          > =>
            lower({
              mapping: [...mapping, { node: "other-node", bone: "spine" }],
            }),
          "repeats bone",
        ),
        nonRootTranslation: throwsError((): void => {
          const source: IAutoMovieClip = clip();
          source.tracks.push({
            channel: {
              kind: "node",
              node: "spine-node",
              path: "translation",
            },
            times: [0, 1],
            values: [0, 0, 0, 0, 0, 0],
            interpolation: "linear",
          });
          lower({
            clip: source,
          });
        }, "must map to hips"),
        oneTime: throwsError(
          (): ReturnType<
            typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
          > =>
            lower({
              clip: {
                ...clip(),
                tracks: [
                  rotation("pelvis-node", [0], [0, 0, 0, 1]),
                  rotation("spine-node", [0], [0, 0, 0, 1]),
                ],
              },
            }),
          "at least two distinct",
        ),
      }, { repeatedBone: true, nonRootTranslation: true, oneTime: true }, "ambiguous mapping and unsupported non-root translation are refused");

    assert.deepEqual({
        emptyMapping: throwsError(
          (): ReturnType<
            typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
          > => lower({ mapping: [] }),
          "explicit node-to-bone mapping",
        ),
        duplicateSkeletonBone: throwsError((): void => {
          const sourceSkeleton: IAutoMovieSkeleton = skeleton();
          sourceSkeleton.bones.push({ ...sourceSkeleton.bones[0]! });
          lower({ sourceSkeleton });
        }, "repeats bone"),
        nonunitRestRotation: throwsError((): void => {
          const sourceSkeleton: IAutoMovieSkeleton = skeleton();
          sourceSkeleton.bones[1]!.rest.rotation.w = 2;
          lower({ sourceSkeleton });
        }, "rest"),
        repeatedNode: throwsError(
          (): ReturnType<
            typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
          > =>
            lower({
              mapping: [...mapping, { node: "spine-node", bone: "head" }],
            }),
          "repeats node",
        ),
        absentBone: throwsError(
          (): ReturnType<
            typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
          > => lower({ mapping: [{ node: "head-node", bone: "head" }] }),
          "absent from source skeleton",
        ),
        nonNodeChannel: throwsError((): void => {
          const source: IAutoMovieClip = clip();
          source.tracks[0] = {
            ...source.tracks[0]!,
            channel: {
              kind: "pointer",
              pointer: "/nodes/0/rotation",
              valueType: "quaternion",
            },
          };
          lower({
            clip: source,
          });
        }, "only node channels"),
        scale: throwsError((): void => {
          const source: IAutoMovieClip = clip();
          source.tracks.push({
            channel: { kind: "node", node: "spine-node", path: "scale" },
            times: [0, 1],
            values: [1, 1, 1, 1, 1, 1],
            interpolation: "linear",
          });
          lower({
            clip: source,
          });
        }, "cannot be represented"),
        weights: throwsError((): void => {
          const source: IAutoMovieClip = clip();
          source.tracks.push({
            channel: { kind: "node", node: "spine-node", path: "weights" },
            times: [0, 1],
            values: [0, 1],
            interpolation: "linear",
          });
          lower({
            clip: source,
          });
        }, "cannot be represented"),
        noChannels: throwsError(
          (): ReturnType<
            typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
          > =>
            lower({
              clip: { ...clip(), tracks: [] },
            }),
          "no mapped channels",
        ),
      }, {
        emptyMapping: true,
        duplicateSkeletonBone: true,
        nonunitRestRotation: true,
        repeatedNode: true,
        absentBone: true,
        nonNodeChannel: true,
        scale: true,
        weights: true,
        noChannels: true,
      }, "skeleton, mapping, channel-kind, and scale boundaries refuse ambiguity");

    const rotationOnly: IAutoMovieClip = clip();
    rotationOnly.tracks = rotationOnly.tracks.slice(1);
    const noHipsClip: IAutoMovieClip = {
      ...clip(),
      tracks: [rotation("spine-node", [0, 1], [0, 0, 0, 1, 0, 0, 0, 1])],
    };
    assert.deepEqual({
        rotationOnlyRoot: lower({
          clip: rotationOnly,
        }).keyframes[0]!.pose.root,
        noHipsRoot: lower({
          clip: noHipsClip,
          mapping: [mapping[0]!],
        }).keyframes[0]!.pose.root,
        characterized: lower({
          sourceJointAxes: {
            spine: {
              flexion: { x: 1, y: 0, z: 0 },
              abduction: { x: 0, y: 0, z: 1 },
              twist: { x: 0, y: 1, z: 0 },
            },
          },
          sourceRestFrames: {
            spine: { flexion: { sign: 1, neutral: 0 } },
          },
        }).keyframes.length,
      }, { rotationOnlyRoot: null, noHipsRoot: null, characterized: 3 }, "root translation is optional and explicit source characterization is consumed");

    const neutral: ReturnType<
      typeof AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion
    > = AutoMovieEngineMotionClip.importedNodeClipToAutoMovieMotion(
      importedNodeMotionTestRestRelativeInput(mapping),
    );
    assert.ok(test12ValuesClose(
        {
          root: neutral.keyframes[0]!.pose.root?.translation,
          spine: neutral.keyframes[0]!.pose.joints.find(
            (joint: IAutoMovieJointPose): boolean => joint.bone === "spine",
          ),
        },
        {
          root: { x: 0, y: 0, z: 0 },
          spine: { bone: "spine", flexion: 0, abduction: 0, twist: 0 },
        },
      ), "absolute imported node TRS is normalized against the source rest pose");
  });
});
