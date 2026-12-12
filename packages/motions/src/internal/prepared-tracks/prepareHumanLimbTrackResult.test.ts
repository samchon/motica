import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanWork,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieSeededChainFit,
  IAutoMovieVector3,
} from "@automovie/interface";

import { motionHumanBody } from "../test/human/motionHumanBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareFitHumanLimb } from "../arm-pose-planning/prepareFitHumanLimb";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareReadPreparedScalar } from "../prepared-track-sampling/prepareReadPreparedScalar";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import type { IHumanLimbTrackKeys } from "./IHumanLimbTrackKeys";
import { prepareHumanLimbTrackResult } from "./prepareHumanLimbTrackResult";

/** The average man's left hand at rest, and keys lifting and reaching it. */
interface IScene {
  body: IAutoMovieMotionHumanBody;
  pose: IAutoMoviePose;
  rest: IAutoMovieVector3;
  goal: (lift: number, reach: number) => IHumanLimbKey["goal"];
  keys: (props: Partial<IHumanLimbTrackKeys>) => IHumanLimbTrackKeys;
}

/** Build a world-space limb track from the body's resting wrist and elbow. */
function scene(): IScene {
  const body: IAutoMovieMotionHumanBody = motionHumanBody("m-average");
  const pose: IAutoMoviePose = prepareResolveHumanPosture(body)({
    root: { x: 0, y: body.measure.hipHeight, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  }).pose;
  const bones: IAutoMovieResolvedBones = preparePoseBones(body, ["leftHand", "leftLowerArm"])(pose);
  const rest: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftHand]!.worldPosition;
  const rotation: IAutoMovieQuaternion = bones[AutoMovieEngineBoneIndex.leftHand]!.worldRotation;
  const elbow: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftLowerArm]!.worldPosition;
  function goal(lift: number, reach: number): IHumanLimbKey["goal"] {
    return {
      point: { x: rest.x, y: rest.y + lift, z: rest.z + reach },
      bend: { x: elbow.x + 0.1, y: elbow.y, z: elbow.z - 0.1 },
      rotation,
    };
  }
  function keys(props: Partial<IHumanLimbTrackKeys>): IHumanLimbTrackKeys {
    return {
      body,
      limb: "leftArm",
      start: 0,
      end: 1,
      command: "test",
      keys: [
        { type: "stop", time: 0, goal: goal(0.15, 0.2), pose },
        { type: "stop", time: 1, goal: goal(0.25, 0.3), pose },
      ],
      ...props,
    };
  }
  return { body, pose, rest, goal, keys };
}

/** A refused track has no playable curve. */
function refusal(props: IHumanLimbTrackKeys): IAutoMovieMotionError {
  const result: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult(props);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  const error: IAutoMovieMotionError = result.errors[0]!;
  assert.equal(error.path, error.axis);
  assert.equal(error.severity, "error");
  assert.ok(error.fix.length > 0);
  return error;
}

test("fits each key once and places the hand through the literal goals", () => {
  const { rest, keys }: IScene = scene();
  const works: IAutoMovieMotionHumanWork[] = [];
  const track: IAutoMovieMotionHumanPreparedLimb = requireMotionValue(prepareHumanLimbTrackResult(
    keys({ work: (work: IAutoMovieMotionHumanWork): void => void works.push(work) }),
  ));
  assert.equal(works.length, 2);
  assert.equal(track.limb, "leftArm");
  assert.equal("wrist" in track, false);
  const c: readonly number[] = track.position.coefficients;
  assert.ok(nclose(c[0]!, rest.x, 1e-12));
  assert.ok(nclose(c[6]!, rest.y + 0.15, 1e-12));
  assert.ok(nclose(c[12]!, rest.z + 0.2, 1e-12));
  // The segment's coefficients sum to its end on the unit interval.
  function sum(from: number): number {
    return c.slice(from, from + 6).reduce((total: number, v: number): number => total + v, 0);
  }
  assert.ok(nclose(sum(6), rest.y + 0.25, 1e-9));
  assert.ok(nclose(sum(12), rest.z + 0.3, 1e-9));
});

test("starts the swivel at the first key's own fit, in radians", () => {
  const { body, pose, goal, keys }: IScene = scene();
  const track: IAutoMovieMotionHumanPreparedLimb = requireMotionValue(prepareHumanLimbTrackResult(keys({})));
  const direct: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, "leftArm")(
    pose,
    goal(0.15, 0.2),
    [],
  ));
  assert.ok(nclose(track.swivel.coefficients[0]!, (direct.seed!.swivel * Math.PI) / 180, 1e-9));
});

/** A straight hinge loses its elbow or knee plane and keeps the fitted turn. */
test("keeps finite swivel through an extended arm and leg between bent keys", () => {
  const { body }: IScene = scene();
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(body);
  const angle: number = Math.PI / 180;
  for (const [limb, middle, end] of [
    ["rightArm", "rightLowerArm", "rightHand"],
    ["rightLeg", "rightLowerLeg", "rightFoot"],
  ] as const) {
    const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [middle, end]);
    const track: IAutoMovieMotionHumanPreparedLimb = requireMotionValue(prepareHumanLimbTrackResult({
      body,
      limb,
      start: 0,
      end: 1,
      command: "straight limb keys",
      keys: [8, 0, 8].map((bend: number, index: number): IHumanLimbKey => {
        const pose: IAutoMoviePose = resolve({
          root: { x: 0, y: body.measure.hipHeight, z: 0 },
          yaw: 0, pitch: 0, roll: 0,
          joints: { [middle]: [bend, 0, 0] },
          limbs: {},
        }).pose;
        const placed: IAutoMovieResolvedBones = bones(pose);
        const joint: IAutoMovieResolvedBone = placed[AutoMovieEngineBoneIndex[end]]!;
        return {
          type: index === 1 ? "pass" : "stop",
          time: index / 2,
          pose,
          goal: {
            point: joint.worldPosition,
            rotation: joint.worldRotation,
            bend: placed[AutoMovieEngineBoneIndex[middle]]!.worldPosition,
            reach: "exact",
          },
        };
      }),
    }));
    const read: ReturnType<typeof prepareReadPreparedScalar> = prepareReadPreparedScalar(track.swivel);
    const straight: number = read(0.5);
    const middleOf: number = (read(0) + read(1)) / 2;
    assert.ok(Number.isFinite(straight) && Math.abs(straight - middleOf) <= angle, limb);
  }
});

test("takes an authored place curve in place of the fitted one", () => {
  const { keys }: IScene = scene();
  const authored: IAutoMovieMotionHumanPreparedCurve = {
    times: [0, 1],
    width: 3,
    degree: 0,
    coefficients: [1, 2, 3],
  };
  const seen: (readonly IHumanLimbKey[])[] = [];
  const props: IHumanLimbTrackKeys = keys({});
  const track: IAutoMovieMotionHumanPreparedLimb = requireMotionValue(prepareHumanLimbTrackResult({
    ...props,
    position: (given: readonly IHumanLimbKey[]): IAutoMovieMotionHumanPreparedCurve => {
      seen.push(given);
      return authored;
    },
  }));
  assert.equal(track.position, authored);
  assert.deepEqual(seen, [props.keys]);
});

test("refuses a path faster than the pace, 1.875 d / T at its peak", () => {
  const { keys }: IScene = scene();
  // A straight minimum-jerk stop-to-stop move of d = 0.1·√2 m over T = 1 s
  // peaks at 1.875 d / T (Flash and Hogan 1985).
  const peak: number = 1.875 * 0.1 * Math.SQRT2;
  const error: IAutoMovieMotionError = refusal(keys({ pace: peak * 0.98 }));
  assert.equal(error.kind, "reach");
  assert.equal(error.axis, "duration");
  requireMotionValue(prepareHumanLimbTrackResult(keys({ pace: peak * 1.02 })));
});

test("returns a duplicate key time as a curve finding without publishing a track", () => {
  const { keys }: IScene = scene();
  const original: IHumanLimbTrackKeys = keys({});
  const error: IAutoMovieMotionError = refusal(keys({
    keys: original.keys.map((key: IHumanLimbKey): IHumanLimbKey => ({ ...key, time: 0 })),
  }));
  assert.equal(error.kind, "parameter");
  assert.match(error.reason, /strictly increasing/);
});

test("refuses a goal in an absent frame and an exact goal past reach", () => {
  const { pose, goal, keys }: IScene = scene();
  const frame: IAutoMovieMotionError = refusal(
    keys({ input: "cup", keys: [{ type: "stop", time: 0, goal: goal(0.15, 0.2), pose }] }),
  );
  assert.equal(frame.kind, "parameter");
  assert.equal(frame.axis, "keys[0].frame");
  const reach: IAutoMovieMotionError = refusal(keys({
    keys: [
      { type: "stop", time: 0, goal: goal(0.15, 0.2), pose },
      { type: "stop", time: 1, goal: { ...goal(0, 3), reach: "exact" }, pose },
    ],
  }));
  assert.equal(reach.kind, "reach");
  assert.equal(reach.axis, "keys[1].leftArm.point");
  assert.ok(nclose(reach.location!.point!.z, goal(0, 3).point.z, 1e-12));
});

test("refuses a goal no elbow lays the hand on by its cause, not a degenerate chain", () => {
  const { body, pose, goal, keys }: IScene = scene();
  // The wrist asked onto its own shoulder: no hinged arm folds that far.
  const shoulder: IAutoMovieVector3 = preparePoseBones(body, ["leftUpperArm"])(pose)[
    AutoMovieEngineBoneIndex.leftUpperArm
  ]!.worldPosition;
  const error: IAutoMovieMotionError = refusal(keys({
    keys: [
      { type: "stop", time: 0, goal: goal(0.15, 0.2), pose },
      { type: "stop", time: 1, goal: { ...goal(0, 0), point: shoulder }, pose },
    ],
  }));
  assert.equal(error.kind, "reach");
  assert.equal(error.axis, "keys[1].goal");
  assert.ok(!error.reason.includes("degenerate"), error.reason);
});
