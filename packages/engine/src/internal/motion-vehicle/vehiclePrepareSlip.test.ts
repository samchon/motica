import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readAckermannSteer } from "./readAckermannSteer";
import { vehiclePrepareAckermann } from "./vehiclePrepareAckermann";
import { vehiclePrepareSlip } from "./vehiclePrepareSlip";

describe("vehiclePrepareSlip", () => {
  const g: number = 9.80665;
  const car = { wheelbase: 2.6, track: 1.5, rear: 1.2, front: 1.1, friction: 1, peak: 6 };
  const path = { curvature: 0.05, speed: 5, acceleration: 0, angle: 0, handbrake: false };

  test("steers by Ackermann with no rear slip when the body follows its path", () => {
    const result = vehiclePrepareSlip(car)(path);
    assert.ok(result.success);
    const forward: number = Math.sqrt(1 - (1.2 * 0.05) ** 2);
    assert.deepEqual(result.value.steer, readAckermannSteer(2.6, 0.75, 0.05, 0.05, forward));
    assert.equal(result.value.rear, 0);
    assert.equal(result.value.wheel, 5 * forward);
    assert.equal(result.value.held, true);
  });

  test("refuses curvature, grip and drift angle at their feasible bounds", () => {
    const radius = vehiclePrepareSlip(car)({ ...path, curvature: 1 });
    assert.ok(!radius.success);
    assert.equal(radius.errors[0]!.cause, "radius");
    assert.equal(radius.errors[0]!.feasible?.maximum, 1 / 1.2);
    const grip = vehiclePrepareSlip(car)({ ...path, speed: 20, curvature: 0.1 });
    assert.ok(!grip.success);
    assert.equal(grip.errors[0]!.cause, "friction");
    assert.ok(nclose(grip.errors[0]!.feasible!.maximum!, Math.sqrt(g / 0.1), 1e-12));
    const pushed = vehiclePrepareSlip(car)({ ...path, acceleration: 2 * g });
    assert.ok(!pushed.success);
    assert.equal(pushed.errors[0]!.feasible, null);
    const angle = vehiclePrepareSlip(car)({ ...path, angle: 120 });
    assert.ok(!angle.success);
    assert.equal(angle.errors[0]!.cause, "angle");
    assert.equal(angle.errors[0]!.feasible?.open, "both");

    const combined = vehiclePrepareSlip(car)({ ...path, curvature: 1, speed: 20, angle: 120 });
    assert.ok(!combined.success);
    assert.deepEqual(combined.errors.map(({ path }) => path), ["$input.curvature", "$input.speed"]);
  });

  test("locks the wheels and loses grip under a handbrake on a bend", () => {
    const result = vehiclePrepareSlip(car)({ ...path, handbrake: true });
    assert.ok(result.success);
    assert.equal(result.value.wheel, 0);
    assert.equal(result.value.held, false);
  });

  test("slips the rear axle by the drift angle on a straight", () => {
    const result = vehiclePrepareSlip(car)({ ...path, curvature: 0, angle: 10 });
    assert.ok(result.success);
    assert.ok(nclose(result.value.rear, -10, 1e-12));
    assert.equal(result.value.held, false);
  });
});

const CHASSIS = {
  wheelbase: 3,
  rear: 1,
  track: 2,
  front: 1.5,
  friction: 1,
  peak: 10,
};
const STRAIGHT = {
  curvature: 0,
  angle: 30,
  speed: 4,
  acceleration: 0,
  handbrake: false,
};
const TOLERANCE = 1e-12;

describe("vehiclePrepareSlip > chassis", () => {
  test("projects straight rolling speed and locks the rear tires on demand", () => {
    const slip = vehiclePrepareSlip(CHASSIS);
    const free = slip(STRAIGHT);
    const locked = slip({ ...STRAIGHT, handbrake: true });
    assert.ok(free.success && locked.success);
    assert.ok(nclose(free.value.steer.mean, -30, TOLERANCE));
    assert.ok(nclose(free.value.wheel, 2 * Math.sqrt(3), TOLERANCE));
    assert.equal(locked.value.wheel, 0);
  });

  test("aligns reversing front tires with their different contact velocities", () => {
    const slip = vehiclePrepareSlip(CHASSIS);
    const result = slip({
      ...STRAIGHT,
      curvature: 0.6,
      speed: 2,
      angle: -90,
      reverse: true,
    });
    assert.ok(result.success);
    const { steer, wheel, rear, held } = result.value;
    // A quarter-turn gives front-axle lateral speed -0.1 and longitudinal
    // speeds 1.5 and 0.3 at the two tires.
    const degrees = 180 / Math.PI;
    assert.ok(nclose(steer.left, -degrees * Math.atan(1 / 15), TOLERANCE));
    assert.ok(nclose(steer.right, -degrees * Math.atan(1 / 3), TOLERANCE));
    assert.ok(nclose(steer.mean, -degrees * Math.atan(1 / 9), TOLERANCE));
    assert.ok(nclose(steer.radius, Math.sqrt(370) / 6, TOLERANCE));
    assert.ok(nclose(wheel, -1.8, TOLERANCE));
    assert.ok(nclose(rear, degrees * Math.atan(17 / 9), TOLERANCE));
    assert.equal(held, false);
  });

  test("reduces to Ackermann at zero slip in either travel direction", () => {
    const slip = vehiclePrepareSlip(CHASSIS);
    const ackermann = vehiclePrepareAckermann(CHASSIS);
    for (const reverse of [false, true]) {
      const path = { ...STRAIGHT, angle: 0, curvature: 0.1, reverse };
      const expected = ackermann(path);
      const result = slip(path);
      assert.ok(expected.success && result.success);
      assert.deepEqual(result.value.steer, expected.value);
    }
  });

  test("identifies the limiting radius, grip, and axle direction", () => {
    const slip = vehiclePrepareSlip(CHASSIS);
    const cases = [
      [{ ...STRAIGHT, curvature: 2 }, "radius"],
      [{ ...STRAIGHT, curvature: 0.1, speed: 20 }, "friction"],
      [{ ...STRAIGHT, angle: 91 }, "angle"],
    ] as const;
    for (const [path, type] of cases) {
      const result = slip(path);
      assert.ok(!result.success);
      assert.equal(result.errors[0]!.cause, type);
    }
  });
});
