import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieVehicle,
  IAutoMovieVehicleAckermann,
} from "@automovie/interface";


import { admitVehicleCoasts } from "./admitVehicleCoasts";
import { admitVehicleGears } from "./admitVehicleGears";
import { admitVehicleLock } from "./admitVehicleLock";
import { admitVehicleRadius } from "./admitVehicleRadius";
import { admitVehicleSteps } from "./admitVehicleSteps";

const straight: IAutoMovieMotionTrajectory.IPlan = {
  kind: "plan",
  trajectory: {
    kind: "timed",
    samples: [{ time: 0, x: 0, z: 0 }, { time: 5, x: 0, z: 10 }],
  },
  length: 10,
  end: 5,
  peak: 2,
  knots: [0, 5],
  bends: [],
  steps: [],
  easements: [],
  instants: [],
  legSpans: [],
  profile: null,
  when: () => assert.fail("admission should use the prepared path limits"),
  at: () => assert.fail("admission should use the prepared path limits"),
};

const bend: IAutoMovieMotionTrajectory.IBend = {
  radiusField: "samples[1]",
  speedField: "samples[1]",
  radius: 2,
  speed: 2,
  time: 1,
};

test("accepts touching coasts and refuses the first overlap or extension", () => {
  const first: IAutoMovieMotionVehicleDrive.ICoast = { from: 1, to: 4 };
  assert.equal(admitVehicleCoasts([first, { from: 4, to: 10 }], straight), null);
  for (const second of [{ from: 3, to: 7 }, { from: 4, to: 11 }, { from: 4, to: 4 }]) {
    const refusal = admitVehicleCoasts([first, second], straight);
    assert.equal(refusal?.errors[0]?.path, "$input.coasts[1]");
    assert.equal(refusal?.errors[0]?.value, second.from);
    assert.deepEqual(refusal?.errors[0]?.feasible, {
      kind: "range",
      minimum: 4,
      maximum: 10,
      unit: "m",
    });
  }
});

test("admits a bend on the axle radius bound and names the narrower field", () => {
  assert.equal(admitVehicleRadius(2, { ...straight, bends: [bend] }), null);
  const refusal = admitVehicleRadius(3, { ...straight, bends: [bend] });
  assert.equal(refusal?.errors[0]?.path, "$input.samples[1]");
  assert.equal(refusal?.errors[0]?.value, 2);
  assert.deepEqual(refusal?.errors[0]?.feasible, {
    kind: "range",
    minimum: 3,
    maximum: null,
    unit: "m",
  });
});

test("measures the lock radius at the root rather than at the rear axle", () => {
  const car: IAutoMovieVehicleAckermann = {
    type: "ackermann",
    wheelbase: 3,
    track: 1.5,
    rear: 4,
    column: "steering",
    ratio: 2,
    lock: 90,
    wheels: [],
  };
  // A 45 degree wheel angle gives a 3 m axle radius and a 5 m root radius.
  assert.equal(
    admitVehicleLock(car, { ...straight, bends: [{ ...bend, radius: 5.1 }] }),
    null,
  );
  const refusal = admitVehicleLock(car, { ...straight, bends: [bend] });
  assert.equal(refusal?.errors[0]?.path, "$input.samples[1]");
  assert.equal(refusal?.errors[0]?.feasible?.kind, "range");
  assert.ok(Math.abs((refusal?.errors[0]?.feasible?.minimum ?? 0) - 5) <= 1e-12);
});

test("allows a standing curvature change and refuses the first moving change", () => {
  const stopped: IAutoMovieMotionTrajectory.IStep = {
    field: "samples[1]",
    distance: 0,
    time: 1,
    before: 0,
    after: 0.25,
    speed: 0,
  };
  assert.equal(admitVehicleSteps({ ...straight, steps: [stopped] }), null);
  const moving: IAutoMovieMotionTrajectory.IStep = {
    ...stopped,
    field: "samples[2]",
    distance: 2,
    time: 2,
    before: 0.25,
    after: -0.125,
    speed: 2,
  };
  const refusal = admitVehicleSteps({ ...straight, steps: [stopped, moving] });
  assert.equal(refusal?.errors[0]?.path, "$input.samples[2]");
  assert.equal(refusal?.errors[0]?.value, -0.375);
  assert.deepEqual(refusal?.errors[0]?.feasible, {
    kind: "range",
    minimum: 0,
    maximum: 0,
    unit: "1/m",
  });
});

test("requires one gear and locates the first invalid tooth count", () => {
  const gear: IAutoMovieVehicle.IGear = { chainring: 32, sprocket: 16 };
  const drive: IAutoMovieVehicle.IChain = {
    crank: "crank",
    driven: "rear",
    gears: [gear],
  };
  assert.equal(admitVehicleGears(drive), null);
  assert.equal(
    admitVehicleGears({ ...drive, gears: [] })?.errors[0]?.path,
    "$input.vehicle.chain.gears",
  );
  const refusal = admitVehicleGears({
    ...drive,
    gears: [gear, { chainring: 32, sprocket: 5.5 }],
  });
  assert.equal(refusal?.errors[0]?.path, "$input.vehicle.chain.gears[1].sprocket");
  assert.equal(refusal?.errors[0]?.value, 5.5);
});
