import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { planMotionTrajectoryLegs } from "../motion-path/timing/planMotionTrajectoryLegs";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { flightAlong } from "./flightAlong";

describe("flightAlong", (): void => {
  test("banks into trajectory turns by atan(v^2 kappa / g) and zeroes speeds outside the trajectory span", (): void => {
    const laid = planMotionTrajectoryLegs({
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 20 },
        { kind: "turn", radius: 50, angle: 90 },
      ],
      startSpeed: 20,
      cruise: 20,
      endSpeed: 20,
    });
    assert.ok(laid.success);

    const flight = flightAlong({ plan: laid.value });
    assert.equal(flight.success, true);

    assert.equal(flight.value.length, laid.value.length);
    assert.equal(flight.value.legs.length, 2);

    // Mid-straight (t = 0.5 s): bank = 0, load = 1, speed = 20 m/s.
    const straightState = flight.value.state(0.5);
    assert.ok(Math.abs(straightState.bank) <= 1e-12);
    assert.ok(Math.abs(straightState.load - 1) <= 1e-12);
    assert.equal(straightState.speed, 20);

    // Mid-turn: curvature = 1 / 50 = 0.02 /m, ratio = 400 * 0.02 / g = 8 / g.
    const midTurnTime: number = (flight.value.legs[1]!.start + flight.value.legs[1]!.end) / 2;
    const turnState = flight.value.state(midTurnTime);
    const ratio: number = 8 / STANDARD_GRAVITY;
    const expectedBank: number = (Math.atan(ratio) * 180) / Math.PI;
    assert.ok(Math.abs(turnState.bank - expectedBank) <= 1e-10);
    assert.ok(Math.abs(turnState.load - Math.hypot(1, ratio)) <= 1e-12);

    // Outside [start, end], speed and velocity drop to zero.
    assert.equal(flight.value.state(-1).speed, 0);
    assert.deepEqual(flight.value.at(flight.value.end + 2).velocity, { x: 0, y: 0, z: 0 });
  });

  test("refuses a trajectory bend whose bank exceeds the declared limit", (): void => {
    const laid = planMotionTrajectoryLegs({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "turn", radius: 10, angle: 90 }],
      startSpeed: 20,
      cruise: 20,
      endSpeed: 20,
    });
    assert.ok(laid.success);

    const refused = flightAlong({ plan: laid.value, bank: 30 });
    assert.equal(refused.success, false);
    assert.equal(refused.errors[0]?.cause, "bank");
  });
});
