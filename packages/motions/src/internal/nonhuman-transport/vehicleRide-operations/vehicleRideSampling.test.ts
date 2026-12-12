import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieVector3,
  IAutoMovieVehicle,
} from "@automovie/interface";


import { prepareVehicleRideSpring } from "./prepareVehicleRideSpring";
import { readVehicleFittedRide } from "./readVehicleFittedRide";
import { readVehicleRideRate } from "./readVehicleRideRate";

const square: readonly IAutoMovieVector3[] = [
  { x: -1, y: -0.5, z: -1 },
  { x: 1, y: -0.5, z: -1 },
  { x: -1, y: -0.5, z: 1 },
  { x: 1, y: -0.5, z: 1 },
];

function state(second: number): IAutoMovieMotionTrajectory.IState {
  return {
    distance: 3 * second + second * second,
    speed: 3 + 2 * second,
    acceleration: 2,
    jerk: 0,
    progress: 3 * second + second * second,
    grade: 0,
    curvature: 0.25,
    curvatureRate: 0,
    curvatureSecond: 0,
    reverse: false,
    placement: {
      translation: { x: 3, y: 6, z: 4 },
      rotation: { x: 0, y: 1, z: 0, w: 0 },
      scale: { x: 1, y: 1, z: 1 },
    },
  };
}

function path(
  at: IAutoMovieMotionTrajectory.IPlan["at"],
): IAutoMovieMotionTrajectory.IPlan {
  return {
    kind: "plan",
    trajectory: {
      kind: "timed",
      samples: [{ time: 0, x: 3, z: 4 }, { time: 0.25, x: 3, z: 5 }],
    },
    length: 1,
    end: 0.25,
    peak: 8,
    instants: [],
    bends: [],
    legSpans: [],
    steps: [],
    easements: [],
    knots: [0, 0.125, 0.25],
    profile: null,
    when: () => assert.fail("A ride adapter must not invert the path clock"),
    at,
  };
}

function close(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${actual} != ${expected}`);
}

test("reads level chassis rates along and across travel in either direction", () => {
  const given = state(0);
  for (const [reverse, direction] of [[false, -1], [true, 1]] as const) {
    const result = readVehicleRideRate({ ...given, reverse });
    assert.ok(result);
    // A half-turn faces -Z, and v^2/r = 9/4 m/s^2 points to the travel's left.
    close(result.velocity.x, 0);
    close(result.velocity.z, direction * 3);
    close(result.acceleration.x, direction * 2.25);
    close(result.acceleration.z, direction * 2);
    assert.deepEqual(result.angularVelocity, { x: 0, y: 0.75, z: 0 });
    assert.deepEqual(result.transform.position, given.placement.translation);
  }
  assert.equal(readVehicleRideRate({ ...given, grade: 0.25 }), null);
});

test("binds the support once and fits each new live ground without rereading the path", () => {
  const sampledTrajectory: number[] = [];
  const sampledGround: number[] = [];
  const reader = readVehicleFittedRide(
    (second) => {
      sampledGround.push(second);
      return { height: (): number => 2 * second };
    },
    path((second) => {
      sampledTrajectory.push(second);
      return state(second);
    }),
    square,
    "residuals",
  );
  assert.ok(typeof reader === "function");

  for (const second of [0.25, 0.125, 0.25]) {
    const answer = reader(state(second), second);
    close(answer.placement.translation.x, 3);
    close(answer.placement.translation.y, 2 * second + 0.5);
    close(answer.placement.translation.z, 4);
    assert.deepEqual(answer.residuals, [0, 0, 0, 0]);
  }
  assert.deepEqual(sampledTrajectory, [0]);
  assert.deepEqual(sampledGround, [0, 0.25, 0.125, 0.25]);
});

test("places an axle pair and locates the empty support refusal", () => {
  const ground = () => ({ height: (): number => 0 });
  const pair = readVehicleFittedRide(
    ground,
    path(state),
    square.slice(0, 2),
    "placement",
  );
  assert.ok(typeof pair === "function");
  close(pair(state(0), 0).placement.translation.y, 0.5);
  assert.equal(pair(state(0), 0).residuals, undefined);

  const refusal = readVehicleFittedRide(ground, path(state), [], "placement");
  assert.ok(typeof refusal !== "function");
  assert.equal(refusal.success, false);
  assert.equal(refusal.errors[0]?.path, "$input.vehicle.samples");
  assert.equal(refusal.errors[0]?.value, 0);
});

test("settles pitch and roll to the signed constant chassis drive without live reads", () => {
  // Standard gravity in m/s². The fixture varies speed and radius so the
  // tangential and centripetal accelerations both stay at one g.
  const gravity: number = 9.80665;
  const modes: IAutoMovieVehicle.ISuspension = {
    pitch: { frequency: 1, damping: 0.5, gradient: 3 },
    roll: { frequency: 1, damping: 0.5, gradient: 4 },
    heave: { frequency: 1, damping: 0.5 },
  };
  for (const [reverse, direction] of [[false, 1], [true, -1]] as const) {
    let reads: number = 0;
    const source = path((second) => {
      reads++;
      const speed: number = 4 + gravity * second;
      return {
        ...state(second),
        speed,
        acceleration: gravity,
        curvature: gravity / (speed * speed),
        reverse,
      };
    });
    const prepared = prepareVehicleRideSpring(modes, source);
    assert.ok("sample" in prepared);
    const before: number = reads;
    assert.ok(before > 0);
    for (const second of [0.25, 0.125, -1, 3, 0.125]) {
      const body = prepared.sample(second);
      close(body.pitch, -direction * 3);
      close(body.roll, direction * 4);
      close(body.heave, 0);
    }
    assert.equal(reads, before);
  }
  const refusal = prepareVehicleRideSpring(
    { ...modes, pitch: { ...modes.pitch, frequency: 0 } },
    path(() => assert.fail("Invalid modes must refuse before sampling the path")),
  );
  assert.ok("success" in refusal && !refusal.success);
  assert.equal(refusal.errors[0]?.path, "$input.vehicle.suspension.pitch.frequency");
});
