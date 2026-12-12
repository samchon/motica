import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionInfluence,
  IAutoMovieMotionModifier,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionAttitude as Attitude,
  AutoMovieEngineMotionAttitude,
  AutoMovieEngineMotionStack,
  AutoMovieEngineQuaternion,
} from "../index";

const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const gravity: IAutoMovieVector3 = { x: 0, y: -10, z: 0 };
const forward: IAutoMovieVector3 = { x: 0, y: 0, z: 3 };
const identity: IAutoMovieQuaternion = { ...zero, w: 1 };
const tolerance = 1e-12;

describe("AutoMovieEngineMotionAttitude.prepareCoordinated", () => {
  test("stands level at rest and tilts according to lateral and forward acceleration", () => {
    const sample = Attitude.prepareCoordinated(gravity);
    const rest = sample({ acceleration: zero, forward });
    assert.ok(rest.success);
    assert.ok(qclose(rest.value.rotation, identity, tolerance));
    assert.ok(nclose(rest.value.tilt, 0, 1e-9));
    assert.ok(nclose(rest.value.bank, 0, 1e-9));
    assert.ok(nclose(rest.value.load, 1, tolerance));

    const turn = sample({ acceleration: { x: 8, y: 0, z: 0 }, forward });
    assert.ok(turn.success);
    const bank = (Math.atan(0.8) * 180) / Math.PI;
    assert.ok(nclose(turn.value.bank, bank, 1e-9));
    assert.ok(nclose(turn.value.tilt, bank, 1e-9));
    assert.ok(nclose(turn.value.load, Math.hypot(1, 0.8), tolerance));

    const drive = sample({ acceleration: { x: 0, y: 0, z: 10 }, forward });
    assert.ok(drive.success);
    assert.ok(nclose(drive.value.tilt, 45, 1e-9));
    assert.ok(nclose(drive.value.bank, 0, 1e-9));
    assert.ok(
      vclose(
        AutoMovieEngineQuaternion.rotateVector(drive.value.rotation, { x: 0, y: 1, z: 0 }),
        { x: 0, y: Math.SQRT1_2, z: Math.SQRT1_2 },
        tolerance,
      ),
    );
  });

  test("refuses free fall and a forward axis aligned with the supporting force", () => {
    const sample = Attitude.prepareCoordinated(gravity);
    const falling = sample({ acceleration: gravity, forward });
    assert.ok(!falling.success);
    assert.equal(falling.errors[0]!.cause, "freefall");
    assert.equal(falling.errors[0]!.axis, "acceleration");
    const aligned = sample({ acceleration: zero, forward: { x: 0, y: 2, z: 0 } });
    assert.ok(!aligned.success);
    assert.equal(aligned.errors[0]!.cause, "forward");
    assert.equal(aligned.errors[0]!.axis, "forward");
  });
});

describe("AutoMovieEngineMotionAttitude.prepareSlew", () => {
  const limits = { start: 2, rate: 60, acceleration: 120, jerk: 600 };
  const goal = yaw(90);

  test("joins both attitudes at rest and reports the derivative of displayed rotation", () => {
    const result: ReturnType<typeof Attitude.prepareSlew> = Attitude.prepareSlew({ from: identity, to: goal, ...limits });
    assert.ok(result.success);
    const plan: Attitude.ISlewPlan = result.value;
    // Two 0.7-second ramps cover 42 degrees, leaving 0.8 seconds of cruise.
    assert.equal(plan.start, 2);
    assert.ok(nclose(plan.end, 4.2, tolerance));
    assert.ok(nclose(plan.angle, 90, 1e-9));
    assert.ok(qclose(plan.at(1).rotation, identity, tolerance));
    assert.ok(qclose(plan.at(3.1).rotation, yaw(45), tolerance));
    assert.ok(qclose(plan.at(plan.end + 1).rotation, goal, tolerance));
    assert.ok(vclose(plan.at(plan.end).angularVelocity, zero, tolerance));
    for (const t of [2.1, 2.4, 3.1, plan.end - 0.2]) {
      const step = 1e-5;
      const rate = separation(plan.at(t - step).rotation, plan.at(t + step).rotation) / (2 * step);
      assert.ok(vclose(plan.at(t).angularVelocity, { x: 0, y: rate, z: 0 }, 1e-4));
    }
  });

  test("uses the same short arc for either quaternion sign and holds zero-angle slews", () => {
    const turned: ReturnType<typeof Attitude.prepareSlew> = Attitude.prepareSlew({
      from: identity,
      to: { x: -goal.x, y: -goal.y, z: -goal.z, w: -goal.w },
      ...limits,
    });
    assert.ok(turned.success);
    const far: Attitude.ISlewPlan = turned.value;
    assert.ok(nclose(far.angle, 90, 1e-9));
    assert.ok(far.at(3.1).angularVelocity.y > 0);
    const unturned: ReturnType<typeof Attitude.prepareSlew> = Attitude.prepareSlew({ from: goal, to: goal, ...limits });
    assert.ok(unturned.success);
    const still: Attitude.ISlewPlan = unturned.value;
    assert.equal(still.end, 2);
    assert.ok(qclose(still.at(3).rotation, goal, tolerance));
  });
});

describe("AutoMovieEngineMotionAttitude.prepareLimit", () => {
  test("bounds each angular speed and reads prepared arcs without fetching new inputs", () => {
    let requests = 0;
    const target = yaw(90);
    const speeds = [90, 45];
    const prepared = Attitude.prepareLimit({
      rotations: (t): IAutoMovieQuaternion[] => {
        ++requests;
        const demanded = t <= 1 ? identity : target;
        return [demanded, demanded];
      },
      speeds,
      start: 1,
      end: 2,
    });
    assert.equal(requests, 241);
    assert.ok(nclose(prepared.remaining[0]!, 0, 1e-6));
    assert.ok(nclose(prepared.remaining[1]!, 45, 1e-6));
    for (const [joint, speed] of speeds.entries())
      assert.ok(nclose(prepared.lag[joint]!, 90 - speed / 240, 1e-6));

    const mid = prepared.at(1.5);
    assert.ok(qclose(mid[0]!, yaw(45), tolerance));
    assert.ok(qclose(mid[1]!, yaw(22.5), tolerance));
    for (let i = 0; i < 100; ++i) {
      const left = prepared.at(1 + i / 100);
      const right = prepared.at(1 + (i + 1) / 100);
      for (const [joint, speed] of speeds.entries())
        assert.ok(
          separation(left[joint]!, right[joint]!) <=
            ((speed * Math.PI) / 180) * 0.01 + 1e-7,
        );
    }
    assert.ok(qclose(prepared.at(2)[0]!, target, tolerance));
    assert.ok(qclose(prepared.at(1)[0]!, identity, tolerance));
    assert.ok(qclose(prepared.at(1.5)[1]!, mid[1]!, tolerance));
    assert.equal(requests, 241);
    assert.ok(qclose(prepared.at(0.5)[0]!, identity, tolerance));
    assert.ok(qclose(prepared.at(2.5)[1]!, target, tolerance));
  });
});

function yaw(degrees: number): IAutoMovieQuaternion {
  const half = (degrees * Math.PI) / 360;
  return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
}

function separation(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): number {
  const near = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z, a.w - b.w);
  const far = Math.hypot(a.x + b.x, a.y + b.y, a.z + b.z, a.w + b.w);
  return 4 * Math.asin(Math.min(near, far) / 2);
}

type Joint = "yaw" | "pitch" | "grip";

type Pose = Record<Joint, IAutoMovieQuaternion>;

type Modifier = IAutoMovieMotionModifier<Joint, Pose>;

/** An analytic test rotation about one coordinate axis. */
function rotation(axis: "x" | "y" | "z", degrees: number): IAutoMovieQuaternion {
  const half: number = (degrees * Math.PI) / 360;
  return { x: 0, y: 0, z: 0, w: Math.cos(half), [axis]: Math.sin(half) };
}

/** Recover the shortest rotation angle in degrees from quaternion chords. */
function distance(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): number {
  const near: number = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z, a.w - b.w);
  const far: number = Math.hypot(a.x + b.x, a.y + b.y, a.z + b.z, a.w + b.w);
  return (720 * Math.asin(Math.min(near, far) / 2)) / Math.PI;
}

describe("AutoMovieEngineMotionAttitude.prepareLimit", (): void => {
  /**
   * A limit stage bounds the joint rotations requested by earlier modifiers.
   *
   * Scenarios:
   *
   * 1. A 60-degree yaw request crosses the quaternion hemisphere. The yaw
   *    follows its 48-degree/s cap and ends the last short span with 6 degrees
   *    remaining. A separate 18-degree pitch reaches its target in one span.
   * 2. Reads within and across keys obey both caps in shuffled order without
   *    resampling the requested rotations.
   * 3. The layer's rotations hold outside the half-open modifier window.
   *    The later contact stage writes the grip independently of the limit.
   */
  test("a limit stage bounds the joint rotations requested by earlier modifiers", (): void => {
    const window: IAutoMovieMotionInfluence = {
      start: 1,
      end: 2.125,
      peak: 1,
      rise: 0,
      fall: 0,
    };
    const joints: readonly ["yaw", "pitch"] = ["yaw", "pitch"];
    const speeds: readonly [number, number] = [48, 96];
    const initial: Pose = {
      yaw: rotation("y", 170),
      pitch: rotation("x", 0),
      grip: rotation("z", 0),
    };
    const target: Pose = {
      yaw: rotation("y", -130),
      pitch: rotation("x", 18),
      grip: rotation("z", 60),
    };
    const planted: IAutoMovieQuaternion = rotation("z", 30);
    const layer: Modifier = {
      name: "request",
      stage: "layer",
      channels: ["yaw", "pitch", "grip"],
      influence: { ...window, start: 0, end: 3 },
      write: ({ time }: IAutoMovieMotionModifier.IWrite<Pose>): Pose =>
        time <= window.start ? initial : target,
    };
    const beforeLimit: (t: number) => Pose = prepareStack([layer]);
    let requests: number = 0;
    const limited: AutoMovieEngineMotionAttitude.ILimited =
      AutoMovieEngineMotionAttitude.prepareLimit({
        rotations: (t: number): readonly IAutoMovieQuaternion[] => {
          ++requests;
          const pose: Pose = beforeLimit(t);
          return joints.map((joint): IAutoMovieQuaternion => pose[joint]);
        },
        speeds,
        start: window.start,
        end: window.end,
        step: 0.25,
      });
    const limit: Modifier = {
      name: "cap",
      stage: "limit",
      channels: joints,
      influence: window,
      write: ({ time, posture }: IAutoMovieMotionModifier.IWrite<Pose>): Pose => {
        const [yaw, pitch]: IAutoMovieQuaternion[] = limited.at(time);
        return { ...posture, yaw: yaw!, pitch: pitch! };
      },
    };
    const contact: Modifier = {
      name: "plant",
      stage: "contact",
      channels: ["grip"],
      influence: layer.influence,
      write: ({ posture }: IAutoMovieMotionModifier.IWrite<Pose>): Pose => ({
        ...posture,
        grip: planted,
      }),
    };
    const read: (t: number) => Pose = prepareStack(
      AutoMovieEngineMotionStack.order([contact, limit, layer]),
      beforeLimit,
    );

    assert.ok(requests === 6 &&
        nclose(limited.lag[0]!, 48) &&
        nclose(limited.remaining[0]!, 6) &&
        nclose(limited.lag[1]!, 0) &&
        nclose(limited.remaining[1]!, 0), "the prepared window reads six keys and reports the lag at them");
    const closing: IAutoMovieQuaternion[] = limited.at(window.end);
    assert.ok(qclose(closing[0]!, rotation("y", 224), 1e-12) &&
        qclose(closing[1]!, target.pitch, 1e-12), "the last eighth of a second gives yaw six degrees of travel");
    for (const t of [2.0625, 1.125, 1.25, 1, 1.375, 1.125]) {
      const pose: Pose = read(t);
      assert.ok(qclose(pose.yaw, rotation("y", 170 + 48 * (t - 1)), 1e-12) &&
          qclose(pose.pitch, rotation("x", Math.min(18, 72 * (t - 1))), 1e-12) &&
          qclose(pose.grip, planted, 1e-12), `prepared rotation at ${t} s`);
    }
    for (const [from, to] of [
      [1.0625, 1.125],
      [1.1875, 1.3125],
      [2.0625, 2.125],
    ] as const) {
      const later: IAutoMovieQuaternion[] = limited.at(to);
      const earlier: IAutoMovieQuaternion[] = limited.at(from);
      assert.ok(speeds.every(
          (speed: number, j: number): boolean =>
            distance(earlier[j]!, later[j]!) <= speed * (to - from) + 1e-9,
        ), `joint speeds between ${from} and ${to} s`);
    }
    assert.ok(qclose(read(0.999).yaw, initial.yaw, 1e-12) &&
        qclose(read(window.end).yaw, target.yaw, 1e-12) &&
        qclose(read(2.126).yaw, target.yaw, 1e-12) &&
        requests === 6, "the half-open stack stage yields to the layer at the right edge");

    function prepareStack(
      modifiers: readonly Modifier[],
      before: (t: number) => Pose = (): Pose => initial,
    ): (t: number) => Pose {
      const apply: ReturnType<
        typeof AutoMovieEngineMotionStack.prepareApply<Joint, Pose, Modifier>
      > = AutoMovieEngineMotionStack.prepareApply<Joint, Pose, Modifier>({
        modifiers,
        // All stages in this fixture have unit influence when active.
        blend: (base: Pose, after: Pose, channels: readonly Joint[]): Pose => {
          const pose: Pose = { ...base };
          for (const channel of channels) pose[channel] = after[channel];
          return pose;
        },
      });
      return (time: number): Pose =>
        apply({
          posture: initial,
          time,
          write: (modifier: Modifier, _index: number, posture: Pose): Pose =>
            modifier.write({ posture, time, before }),
        });
    }
  });
});
