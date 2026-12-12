import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { describe, test } from "vitest";
import type {
  AutoMovieArkitChannel,
  AutoMovieSkinJoint,
  IAutoMovieExpressionJoint,
  IAutoMovieHelperPose,
  IAutoMovieJointPose,
  IAutoMovieMotionSample,
  IAutoMoviePose,
  IAutoMovieVisemeJoint,
} from "@automovie/interface";

import { prepareMorphTargetWeights } from "../skinning/prepareMorphTargetWeights";
import { HELPER_TEST_SKELETON } from "../test/helper-joints/HELPER_TEST_SKELETON";
import { prepareResolveExpressionJoints } from "./prepareResolveExpressionJoints";
import { visemeExpressionWeights } from "./visemeExpressionWeights";

const BINDINGS: IAutoMovieExpressionJoint[] = [
  { channel: "jawOpen", joint: "jaw", flexion: 24, abduction: 0, twist: 0 },
  { channel: "eyeBlinkLeft", joint: "leftUpperLid", flexion: 40, abduction: 0, twist: 0 },
  { channel: "eyeSquintLeft", joint: "leftUpperLid", flexion: 16, abduction: 0, twist: 0 },
  {
    channel: "tongueOut",
    joint: "tongueRoot",
    flexion: 0,
    abduction: 0,
    twist: 0,
    translation: { x: 0, y: 0, z: 0.006 },
  },
];

function sample(
  weights: Partial<Record<AutoMovieArkitChannel, number>>,
  joints: IAutoMovieJointPose[] = [],
): IAutoMovieMotionSample {
  return {
    pose: { skeleton: HELPER_TEST_SKELETON.id, root: null, joints },
    expression: {
      preset: "neutral",
      intensity: 0,
      blendshapes: Object.entries(weights).map(([channel, weight]) => ({
        channel: channel as AutoMovieArkitChannel,
        weight: weight!,
      })),
    },
  };
}

function angle(pose: IAutoMoviePose, joint: AutoMovieSkinJoint): number {
  const found: IAutoMovieJointPose | IAutoMovieHelperPose | undefined =
    pose.joints.find((j) => j.bone === joint) ??
    pose.helpers?.find((h) => h.bone === joint);
  return found?.flexion ?? 0;
}

function slide(pose: IAutoMoviePose, joint: AutoMovieSkinJoint): number {
  return pose.helpers?.find((h) => h.bone === joint)?.translation?.z ?? 0;
}

describe("prepareResolveExpressionJoints", (): void => {
  const resolve = prepareResolveExpressionJoints(HELPER_TEST_SKELETON, BINDINGS);

  test("moves each bound joint by its channel's weight times its motion, a weight over one read as one", (): void => {
    const pose: IAutoMoviePose = resolve(
      sample({ jawOpen: 0.5, eyeBlinkLeft: 0.25, tongueOut: 2 }),
    ).pose;
    assert.ok(nclose(angle(pose, "jaw"), 12, 1e-12));
    assert.ok(nclose(angle(pose, "leftUpperLid"), 10, 1e-12));
    assert.ok(nclose(slide(pose, "tongueRoot"), 0.006, 1e-15));
  });

  test("adds the channels on a joint to the pose's own angle and clamps the sum to the joint's range", (): void => {
    const pose: IAutoMoviePose = resolve(
      sample({ jawOpen: 1, eyeBlinkLeft: 1, eyeSquintLeft: 0.5 }, [
        { bone: "jaw", flexion: 10, abduction: null, twist: null },
      ]),
    ).pose;
    // 10 + 24 = 34 holds at the jaw's 30; 40 + 8 = 48 is inside the lid's 50.
    assert.ok(nclose(angle(pose, "jaw"), 30, 1e-12));
    assert.ok(nclose(angle(pose, "leftUpperLid"), 48, 1e-12));
    const full: IAutoMoviePose = resolve(
      sample({ eyeBlinkLeft: 1, eyeSquintLeft: 1 }),
    ).pose;
    // 40 + 16 = 56 holds at 50.
    assert.ok(nclose(angle(full, "leftUpperLid"), 50, 1e-12));
  });

  test("clamps a slide to the helper's slide range", (): void => {
    const far = prepareResolveExpressionJoints(HELPER_TEST_SKELETON, [
      { ...BINDINGS[3]!, translation: { x: 0, y: 0, z: 0.02 } },
    ]);
    assert.ok(nclose(slide(far(sample({ tongueOut: 1 })).pose, "tongueRoot"), 0.01, 1e-15));
  });

  test("returns the sample itself without an expression or a weighted bound channel, and keeps the expression", (): void => {
    const none: IAutoMovieMotionSample = { ...sample({}), expression: null };
    assert.equal(resolve(none), none);
    const idle: IAutoMovieMotionSample = sample({ mouthSmileLeft: 1 });
    assert.equal(resolve(idle), idle);
    const moved: IAutoMovieMotionSample = sample({ jawOpen: 1 });
    assert.equal(resolve(moved).expression, moved.expression);
  });

  test("gives a joint-driven corrective the same weight whether the pose or the channel turned the joint", (): void => {
    const weights = prepareMorphTargetWeights([
      {
        name: "lidFold",
        driver: {
          bone: "leftUpperLid",
          axis: "flexion",
          curve: { points: [{ source: 0, output: 0 }, { source: 40, output: 1 }] },
        },
      },
    ]);
    const posed: IAutoMoviePose = {
      skeleton: HELPER_TEST_SKELETON.id,
      root: null,
      joints: [],
      helpers: [{ bone: "leftUpperLid", flexion: 20, abduction: null, twist: null }],
    };
    const channeled: IAutoMoviePose = resolve(sample({ eyeBlinkLeft: 0.5 })).pose;
    assert.ok(nclose(weights(posed)[0]!, 0.5, 1e-12));
    assert.ok(nclose(weights(channeled)[0]!, 0.5, 1e-12));
  });
});

describe("prepareResolveExpressionJoints with visemes", (): void => {
  const VISEMES: IAutoMovieVisemeJoint[] = [
    { viseme: "aa", joint: "jaw", flexion: 20, abduction: 0, twist: 0 },
    { viseme: "TH", joint: "jaw", flexion: 6, abduction: 0, twist: 0 },
    {
      viseme: "TH",
      joint: "tongueRoot",
      flexion: 0,
      abduction: 0,
      twist: 0,
      translation: { x: 0, y: 0, z: 0.004 },
    },
  ];
  const resolve = prepareResolveExpressionJoints(
    HELPER_TEST_SKELETON,
    BINDINGS,
    VISEMES,
  );

  test("moves each viseme-bound joint by the viseme-weighted sum of its motions, its channels yielding by the speaking share", (): void => {
    const pose: IAutoMoviePose = resolve(
      sample({ jawOpen: 1, tongueOut: 1, eyeBlinkLeft: 0.5 }),
      { aa: 0.5, TH: 0.25, sil: 0.25 },
    ).pose;
    // The speaking share is 0.75, so the channels keep a quarter.
    assert.ok(nclose(angle(pose, "jaw"), 0.25 * 24 + 0.5 * 20 + 0.25 * 6, 1e-12));
    assert.ok(nclose(slide(pose, "tongueRoot"), 0.25 * 0.006 + 0.25 * 0.004, 1e-15));
    // A channel on a joint no viseme binds keeps its authored weight.
    assert.ok(nclose(angle(pose, "leftUpperLid"), 20, 1e-12));
    // A held viseme owns its joints alone.
    const held: IAutoMoviePose = resolve(sample({ jawOpen: 1, tongueOut: 1 }), { TH: 1 }).pose;
    assert.ok(nclose(angle(held, "jaw"), 6, 1e-12));
    assert.ok(nclose(slide(held, "tongueRoot"), 0.004, 1e-15));
  });

  test("moves a joint continuously as a line begins", (): void => {
    const authored: IAutoMovieMotionSample = sample({ jawOpen: 0.5, tongueOut: 1 });
    const before: IAutoMoviePose = resolve(authored, { sil: 1 }).pose;
    const onset: IAutoMoviePose = resolve(authored, { aa: 1e-6, sil: 1 - 1e-6 }).pose;
    // One millionth of speech moves the jaw by at most a millionth of its
    // channel's and its viseme's motions.
    assert.ok(nclose(angle(onset, "jaw"), angle(before, "jaw"), 1e-6 * (24 + 20)));
    assert.ok(nclose(slide(onset, "tongueRoot"), slide(before, "tongueRoot"), 1e-6 * (0.006 + 0.004)));
  });

  test("resolves { sil: 1 } and no visemes as the channels alone", (): void => {
    const authored: IAutoMovieMotionSample = sample({ jawOpen: 0.5, tongueOut: 1 });
    assert.deepEqual(resolve(authored, { sil: 1 }), resolve(authored));
    assert.deepEqual(
      resolve(authored, { sil: 1 }),
      prepareResolveExpressionJoints(HELPER_TEST_SKELETON, BINDINGS)(authored),
    );
    const none: IAutoMovieMotionSample = { ...sample({}), expression: null };
    assert.equal(resolve(none, { sil: 1 }), none);
  });

  test("resolves a model without viseme bindings exactly as before", (): void => {
    const plain = prepareResolveExpressionJoints(HELPER_TEST_SKELETON, BINDINGS);
    const authored: IAutoMovieMotionSample = sample({ jawOpen: 0.5, eyeBlinkLeft: 1 });
    assert.deepEqual(plain(authored, { aa: 1 }), plain(authored));
  });

  test("weighs each viseme's target by its weight and yields the owned channels' targets by the speaking share", (): void => {
    const channels: Map<string, number> = new Map([
      ["jawOpen", 1],
      ["tongueOut", 0.5],
      ["eyeBlinkLeft", 1],
    ]);
    const speaking = visemeExpressionWeights(channels, { aa: 0.5, TH: 0.5 }, BINDINGS, VISEMES);
    assert.equal(speaking.get("viseme_aa"), 0.5);
    assert.equal(speaking.get("viseme_TH"), 0.5);
    assert.equal(speaking.get("viseme_PP"), 0);
    assert.equal(speaking.get("jawOpen"), 0);
    assert.equal(speaking.get("tongueOut"), 0);
    assert.equal(speaking.has("eyeBlinkLeft"), false);
    const onset = visemeExpressionWeights(channels, { aa: 0.25, sil: 0.75 }, BINDINGS, VISEMES);
    assert.equal(onset.get("viseme_aa"), 0.25);
    assert.equal(onset.get("jawOpen"), 0.75);
    assert.equal(onset.get("tongueOut"), 0.375);
    const silent = visemeExpressionWeights(channels, { sil: 1 }, BINDINGS, VISEMES);
    assert.ok([...silent.keys()].every((name: string): boolean => name.startsWith("viseme_")));
    assert.ok([...silent.values()].every((w: number): boolean => w === 0));
  });
});
