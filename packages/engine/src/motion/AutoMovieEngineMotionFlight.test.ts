import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import {
  AutoMovieEngineMotionFlight as Flight,
  AutoMovieEngineMotionFlight,
  AutoMovieEngineMotionTrajectoryPlanner as Trajectory,
} from "../index";

const gravity = 9.80665;

describe("AutoMovieEngineMotionFlight.along", () => {
  test("banks for one gravity and refuses a lower bank limit", () => {
    const plan = constantSpeedTrajectory([
      { kind: "turn", radius: gravity, angle: 90 },
    ]);
    const built = Flight.along({ plan });
    assert.ok(built.success);
    const state = built.value.state(Math.PI / 4);
    assert.ok(nclose(state.bank, 45, 1e-10));
    assert.ok(nclose(state.load, Math.SQRT2, 1e-10));

    const limited = Flight.along({ plan, bank: 44 });
    assert.ok(!limited.success);
    assert.equal(limited.errors[0]!.cause, "bank");
    assert.deepEqual(limited.value.state(Math.PI / 4), state);
    assert.equal(limited.errors[0]?.location?.filmTime, plan.bends[0]?.time);
  });

  test("banks for the local acceleration inside a steering easement", () => {
    const plan = constantSpeedTrajectory([
      { kind: "straight", length: 12 },
      { kind: "clothoid", length: 4, curvature: 1 / gravity },
      { kind: "turn", radius: gravity, angle: 90 },
    ]);
    const built = Flight.along({ plan });
    assert.ok(built.success);
    // Halfway along the four-meter easement, curvature is half that of the turn.
    const state = built.value.state(14 / gravity);
    assert.ok(nclose(state.bank, (Math.atan(0.5) * 180) / Math.PI, 1e-9));
    assert.ok(nclose(state.load, Math.hypot(1, 0.5), 1e-9));
  });
});

describe("AutoMovieEngineMotionFlight.prepare", () => {
  test("reaches the runway within the touchdown sink bound", () => {
    const built = Flight.prepare({
      start: {
        position: { x: 0, y: 12, z: 0 },
        heading: 0,
        climb: -6,
        speed: 20,
        time: 2,
      },
      acceleration: 3,
      deceleration: 4,
      legs: [
        {
          type: "flare",
          ground: 2,
          height: 5,
          descent: 6,
          sink: 0.5,
          pitch: 8,
          touchdown: 20,
          speed: 0,
        },
      ],
    });
    assert.ok(built.success);
    const event = built.value.instants.find(
      (instant) => instant.label === "touchdown",
    );
    assert.ok(event);
    const before = built.value.at(event.time - 0.001);
    assert.ok(before.transform.position.y > 2);
    assert.ok(before.velocity.y >= -0.5 && before.velocity.y < 0);
    assert.ok(nclose(built.value.at(event.time).transform.position.y, 2, 1e-10));
  });

  test("checks peak loop load between the vertical endpoints", () => {
    const props: Flight.IProps = {
      start: {
        position: { x: 0, y: 20, z: 0 },
        heading: 0,
        climb: -90,
        speed: gravity,
        time: 0,
      },
      acceleration: 1,
      deceleration: 1,
      legs: [{ type: "loop", radius: gravity, angle: 180, speed: gravity }],
    };
    // Centripetal acceleration at the bottom adds one gravity to the load.
    const refused = Flight.prepare({ ...props, load: 1.5 });
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]!.cause, "load");
    assert.ok(Flight.prepare({ ...props, load: 2.01 }).success);
  });
});

function constantSpeedTrajectory(
  legs: IAutoMovieMotionTrajectory.ITrajectory["legs"],
): IAutoMovieMotionTrajectory.IPlan {
  const built = Trajectory.plan({
    start: { x: 0, z: 0, heading: 0 },
    cruise: gravity,
    startSpeed: gravity,
    endSpeed: gravity,
    legs,
  });
  assert.ok(built.success);
  return built.value;
}

describe("AutoMovieEngineMotionFlight.prepare", (): void => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the accepted straight leg and rejected acceleration in the next leg.
   * @evidence contracts/development/testing.md#behavioral-verification Reads the admitted prefix and exact location through the public failed flight result.
   * @evidence contracts/development/testing.md#independent-expectations Four metres per second traverses the first eight metres in two seconds. A one-metre second leg cannot reach one hundred metres per second under the stated acceleration.
   */
  test("retains the admitted leg when the next leg exceeds the acceleration limit", (): void => {
    const result: Flight.IResult = Flight.prepare({
      start: { position: { x: 0, y: 2, z: 0 }, heading: 0, climb: 0, speed: 4, time: 0 },
      acceleration: 2, deceleration: 2,
      legs: [
        { type: "climb", length: 8, angle: 0, speed: 4 },
        { type: "climb", length: 1, angle: 0, speed: 100 },
      ],
    });
    if (result.success) assert.fail("The unattainable leg was admitted");
    assert.equal(result.value.at(1).transform.position.z, 4);
    assert.equal(result.value.at(3).transform.position.z, 8);
    assert.deepEqual(result.value.instants, [{ label: "leg1Start", time: 0 }]);
    assert.equal(result.errors[0]?.path, "$input.legs[1].speed");
    assert.deepEqual(result.errors[0]?.location, { filmTime: 2, point: { x: 0, y: 2, z: 8 } });
  });

  /**
   * Pin manoeuvre ownership and the captured film clock of a prepared flight.
   *
   * Scenarios:
   * 1. A straight flight accelerates only on its middle leg. An exact join
   *    takes the following leg's acceleration, and the last instant still moves.
   * 2. Off-window reads hold the nearest pose. Shuffled reads keep the same
   *    poses and rates after the caller changes its input start time.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads the prepared flight at and around each leg boundary through the engine entry.
   * @evidence contracts/development/testing.md#independent-expectations Uses constant-speed motion and the middle leg's two-second constant acceleration to derive position, speed and acceleration.
   */
  test("pin manoeuvre ownership and the captured film clock of a prepared flight", (): void => {
    const start: AutoMovieEngineMotionFlight.IStart = {
      position: { x: 1, y: 2, z: 3 },
      heading: 0,
      climb: 0,
      speed: 4,
      time: 3,
    };
    const prepared: ReturnType<typeof AutoMovieEngineMotionFlight.prepare> =
      AutoMovieEngineMotionFlight.prepare({
        start,
        acceleration: 2,
        deceleration: 2,
        legs: [
          { type: "climb", length: 8, angle: 0, speed: 4 },
          { type: "climb", length: 12, angle: 0, speed: 8 },
          { type: "climb", length: 16, angle: 0, speed: 8 },
        ],
      });
    if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
    const plan: AutoMovieEngineMotionFlight.IPlan = prepared.value;

    const cases = [
      { time: 2, z: 3, speed: 0, acceleration: 0 },
      { time: 3, z: 3, speed: 4, acceleration: 0 },
      { time: 4.5, z: 9, speed: 4, acceleration: 0 },
      { time: 5, z: 11, speed: 4, acceleration: 2 },
      { time: 6, z: 16, speed: 6, acceleration: 2 },
      { time: 7, z: 23, speed: 8, acceleration: 0 },
      { time: 9, z: 39, speed: 8, acceleration: 0 },
      { time: 10, z: 39, speed: 0, acceleration: 0 },
    ] as const;
    function check(witness: (typeof cases)[number]): void {
      const state: AutoMovieEngineMotionFlight.IState = plan.state(witness.time);
      assert.ok(nclose(state.frame.transform.position.z, witness.z, 1e-12) &&
          nclose(state.frame.velocity.z, witness.speed, 1e-12) &&
          nclose(state.frame.acceleration.z, witness.acceleration, 1e-12) &&
          nclose(state.speed, witness.speed, 1e-12), `position and rate at film second ${witness.time}`);
    }
    for (const witness of cases) check(witness);
    start.time = 100;
    for (const index of [7, 4, 1, 6, 0, 5, 3, 2]) check(cases[index]!);
  });
});
