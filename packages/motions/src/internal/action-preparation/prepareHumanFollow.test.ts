import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";
import { requireMotionValue } from "../test/motions/requireMotionValue";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedMotion } from "../test/motions/preparedMotion";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanFollow } from "./prepareHumanFollow";

/** The window the hand swings over, seconds. */
const FROM: number = 0.6;
const END: number = 2;

/** The follow's natural frequency, hertz, and damping ratio. */
const HERTZ: number = 2;
const ZETA: number = 0.3;

let body: IAutoMovieMotionHumanBody;
let context: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  body = await humanFixtureBody("m-average");
  context = motionActionContext(body, {});
});

/** The entry posture with its root shifted by `shift(t)`. */
function carried(
  shift: (t: number) => IAutoMovieVector3,
): (t: number) => IAutoMovieMotionHumanPosture {
  const rest: IAutoMovieMotionHumanPosture = context.entry.posture;
  return (t: number): IAutoMovieMotionHumanPosture => {
    const by: IAutoMovieVector3 = shift(t);
    return {
      ...rest,
      root: { x: rest.root.x + by.x, y: rest.root.y + by.y, z: rest.root.z + by.z },
    };
  };
}

/**
 * The left hand following the left forearm over a carriage beneath, read
 * through the evaluator with the carriage under the follow's tracks.
 */
function follow(
  carriage: (t: number) => IAutoMovieMotionHumanPosture,
): (t: number) => IAutoMovieMotionHumanPosture {
  const under: IAutoMovieMotionHumanPreparedTrack = {
    type: "posture",
    name: "carriage",
    start: 0,
    end: END,
    slot: 0,
    over: false,
    channels: ["root"],
    driven: ["root"],
    read: carriage,
  };
  const beneath: IAutoMovieMotionHumanPreparedPart = preparedMotion.part({
    tracks: [under],
  });
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = requireMotionValue(prepareHumanFollow(
    { ...context, beneath: [beneath] },
    {
      driver: "leftLowerArm",
      chain: ["leftHand"],
      frequency: HERTZ,
      damping: ZETA,
      window: { start: FROM, end: END },
    },
  ));
  const read = AutoMovieMotionHumanEvaluator.prepareRead(body, {
    ...preparedMotion.of([under, ...tracks]),
    end: END,
  });
  return (t: number): IAutoMovieMotionHumanPosture =>
    read(t, [], undefined, context.entry.posture);
}

/** The hand's clinical angles in a posture. */
function hand(posture: IAutoMovieMotionHumanPosture): readonly number[] {
  return posture.joints.leftHand ?? [0, 0, 0];
}

/** The left hand's tip: the centroid of its children's origins, world metres. */
function tip(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
  const children: AutoMovieHumanoidBone[] = body.skeleton.bones
    .filter((bone: IAutoMovieBone): boolean => bone.parent === "leftHand")
    .map((bone: IAutoMovieBone): AutoMovieHumanoidBone => bone.bone);
  const placed = body.poseResolution
    .prepareBones(children)
    .map(AutoMovieMotionHumanPosture.prepareDisplay(body)(posture));
  const sum: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  for (const child of children) {
    const at: IAutoMovieVector3 =
      placed[AutoMovieEngineBoneIndex[child]]!.worldPosition;
    sum.x += at.x / children.length;
    sum.y += at.y / children.length;
    sum.z += at.z / children.length;
  }
  return sum;
}

test("a still or uniformly moving carriage leaves the hand's angles as they are", () => {
  const rest: readonly number[] = hand(context.entry.posture);
  for (const shift of [
    (): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 }),
    (t: number): IAutoMovieVector3 => ({ x: t, y: 0, z: 0 }),
  ]) {
    const read = follow(carried(shift));
    for (const t of [FROM, FROM + 0.2, FROM + 0.7, FROM + 1.3])
      hand(read(t)).forEach((angle: number, i: number): void =>
        assert.ok(Math.abs(angle - rest[i]!) <= 1e-6, `${t} s, axis ${i}`),
      );
  }
});

test("an accelerating carriage makes the hand trail by the damped step response", () => {
  // The root accelerates forward (+z) at `a` from the window's opening.
  const a: number = 3;
  const carriage = carried((t: number): IAutoMovieVector3 => ({
    x: 0,
    y: 0,
    z: t > FROM ? 0.5 * a * (t - FROM) ** 2 : 0,
  }));
  const read = follow(carriage);
  const t: number = 0.15;
  const trail: number = tip(read(FROM + t)).z - tip(carriage(FROM + t)).z;
  // An underdamped oscillator's step response to the base acceleration,
  // −(a/ω²)(1 − e^(−ζωt)(cos ω_d t + (ζω/ω_d) sin ω_d t)).
  const omega: number = 2 * Math.PI * HERTZ;
  const damped: number = omega * Math.sqrt(1 - ZETA * ZETA);
  const expected: number =
    -(a / (omega * omega)) *
    (1 -
      Math.exp(-ZETA * omega * t) *
        (Math.cos(damped * t) +
          ((ZETA * omega) / damped) * Math.sin(damped * t)));
  assert.ok(trail < 0, `trail ${trail}`);
  assert.ok(
    Math.abs(trail - expected) <= 0.1 * Math.abs(expected),
    `trail ${trail}, expected ${expected}`,
  );
});

test("reads in any order give the same angles", () => {
  const carriage = carried((t: number): IAutoMovieVector3 => ({
    x: 0,
    y: 0,
    z: t > FROM ? 1.5 * (t - FROM) ** 2 : 0,
  }));
  const times: readonly number[] = [FROM + 0.1, FROM + 0.4, FROM + 0.9];
  const forward = follow(carriage);
  const ascending: (readonly number[])[] = times.map((t: number) =>
    hand(forward(t)),
  );
  const backward = follow(carriage);
  const descending: (readonly number[])[] = [...times]
    .reverse()
    .map((t: number) => hand(backward(t)))
    .reverse();
  assert.deepEqual(descending, ascending);
});
