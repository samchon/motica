import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { prepareFlight } from "./prepareFlight";

const START = {
  position: { x: 0, y: 100, z: 0 },
  heading: 0,
  climb: 0,
  speed: 20,
  time: 1,
};

describe("prepareFlight", (): void => {
  test("plans level acceleration and coordinated turns with exact bank atan(v^2 / (g R)) and stationary outside bounds", (): void => {
    const planned = prepareFlight({
      start: START,
      acceleration: 10,
      deceleration: 10,
      legs: [
        { type: "climb", length: 50, angle: 0, speed: 30 },
        { type: "turn", radius: 100, angle: 90, speed: 30 },
      ],
    });
    assert.equal(planned.success, true);
    if (!planned.success) return;

    // Leg 1 duration = 2 * 50 / (20 + 30) = 2 s (accel = 5 m/s^2 <= 10).
    assert.equal(planned.value.start, 1);
    assert.equal(planned.value.legs[0]!.start, 1);
    assert.ok(Math.abs(planned.value.legs[0]!.end - 3) <= 1e-12);

    // During constant-speed 90° left turn at v = 30 m/s, R = 100 m:
    // lateral = v^2 / R = 9 m/s^2, lift = g -> bank = atan2(9, g) * 180 / pi, load = hypot(g, 9) / g.
    const midTurnTime: number = (planned.value.legs[1]!.start + planned.value.legs[1]!.end) / 2;
    const midTurn = planned.value.state(midTurnTime);
    const expectedBank: number = (Math.atan2(9, STANDARD_GRAVITY) * 180) / Math.PI;
    const expectedLoad: number = Math.hypot(STANDARD_GRAVITY, 9) / STANDARD_GRAVITY;
    assert.ok(Math.abs(midTurn.bank - expectedBank) <= 1e-10, `bank ${midTurn.bank}`);
    assert.ok(Math.abs(midTurn.load - expectedLoad) <= 1e-12, `load ${midTurn.load}`);

    // Before start and after end, velocities and rates drop to zero.
    assert.equal(planned.value.state(0).speed, 0);
    assert.deepEqual(planned.value.at(planned.value.end + 5).velocity, { x: 0, y: 0, z: 0 });
  });

  test("refuses empty legs, infeasible leg acceleration, and bank or load exceedances", (): void => {
    assert.equal(
      prepareFlight({ start: START, acceleration: 10, deceleration: 10, legs: [] }).success,
      false,
    );
    const tooFast = prepareFlight({
      start: START,
      acceleration: 2,
      deceleration: 2,
      legs: [{ type: "climb", length: 10, angle: 0, speed: 50 }],
    });
    assert.equal(tooFast.success, false);
    if (!tooFast.success) {
      assert.equal(tooFast.errors[0]?.cause, "speed");
      assert.deepEqual(tooFast.value.at(START.time + 3).transform.position, START.position);
    }

    const overBank = prepareFlight({
      start: START,
      acceleration: 10,
      deceleration: 10,
      bank: 20,
      legs: [{ type: "turn", radius: 20, angle: 90, speed: 20 }],
    });
    assert.equal(overBank.success, false);
    if (!overBank.success) assert.equal(overBank.errors[0]?.cause, "bank");
  });
});
