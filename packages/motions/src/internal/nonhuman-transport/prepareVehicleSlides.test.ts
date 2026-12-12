import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionTrajectory, IAutoMovieMotionVehicleDrive } from "@automovie/interface";

import { vehicleEntities } from "../test/motions/vehicleEntities";

import type { IVehicleRollGridInput } from "./vehicleRoll";
import { prepareVehicleSlides } from "./prepareVehicleSlides";

/** A 20 m straight at a steady 2 m/s. */
const STRAIGHT: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 20 }],
  cruise: 2,
  startSpeed: 2,
  endSpeed: 2,
});

/** The fixture car. */
const CAR = vehicleEntities.car().vehicle;

/** A 10-degree slide from 4 m to 12 m with 2 m ramps. */
const SLIDE: IAutoMovieMotionVehicleDrive.ISlip = {
  from: 4,
  to: 12,
  angle: 10,
  ramp: 2,
  friction: 1,
  peak: 15,
  front: 1,
};

/** A straight state at a distance along the course. */
function state(distance: number): IVehicleRollGridInput {
  return { distance, curvature: 0, grade: 0, reverse: false, speed: 2 };
}

/** The straight counting its reads. */
function counted(): { trajectory: IAutoMovieMotionTrajectory.IPlan; reads: { at: number; when: number } } {
  const reads = { at: 0, when: 0 };
  return {
    reads,
    trajectory: {
      ...STRAIGHT,
      at: (t: number) => {
        ++reads.at;
        return STRAIGHT.at(t);
      },
      when: (distance: number) => {
        ++reads.when;
        return STRAIGHT.when(distance);
      },
    },
  };
}

/** The prepared slides, failing the test on a refusal or no window. */
function slides(slips: IAutoMovieMotionVehicleDrive.ISlip[], trajectory = STRAIGHT) {
  const result = prepareVehicleSlides(CAR, trajectory, slips);
  assert.ok(result !== undefined && !("success" in result));
  return result;
}

describe("prepareVehicleSlides", () => {
  test("binds no window for a slide that neither turns nor locks", () => {
    assert.equal(prepareVehicleSlides(CAR, STRAIGHT, [{ ...SLIDE, angle: 0 }]), undefined);
  });

  test("ramps the slip angle in and out over each ramp and holds it between", () => {
    const { frame } = slides([SLIDE]);
    assert.equal(frame(3.5), undefined);
    assert.ok(Math.abs(frame(5)!.angle - 5) <= 1e-12);
    assert.ok(Math.abs(frame(8)!.angle - 10) <= 1e-12);
    assert.ok(Math.abs(frame(11)!.angle - 5) <= 1e-12);
    assert.equal(frame(12), undefined);
  });

  test("countersteers a straight slide by its whole angle", () => {
    // On a straight the ideal steer is zero, so the column takes the slip.
    assert.ok(Math.abs(slides([SLIDE]).frame(8)!.mean + 10) <= 1e-9);
  });

  test("adds the slide's ends and ramp ends to the trajectory's knots", () => {
    const { knots } = slides([SLIDE]);
    for (const t of [2, 3, 5, 6]) assert.ok(knots.includes(t));
    assert.deepEqual(knots, [...knots].sort((a, b) => a - b));
  });

  test("locks a rear wheel under the handbrake and rolls it outside the slide", () => {
    const { factor } = slides([{ ...SLIDE, handbrake: true }]);
    const rear = factor({ x: 0.75, y: 0, z: -1.35 }, () => 1);
    assert.equal(rear(state(8)), 0);
    assert.equal(rear(state(14)), 1);
  });

  test("keeps a drifting rear wheel rolling slower than the course", () => {
    const rate = slides([SLIDE]).factor({ x: 0.75, y: 0, z: -1.35 }, () => 1)(state(8));
    assert.ok(rate > 0 && rate < 1);
  });

  test("refuses unordered, overlong or negatively ramped slides", () => {
    for (const [slips, axis] of [
      [[SLIDE, { ...SLIDE, from: 10, to: 14 }], "slips[1]"],
      [[{ ...SLIDE, to: 20.5 }], "slips[0]"],
      [[{ ...SLIDE, ramp: -1 }], "slips[0]"],
      [[{ ...SLIDE, to: 4 }], "slips[0]"],
    ] as const) {
      const refused = prepareVehicleSlides(CAR, STRAIGHT, [...slips]);
      assert.ok(refused !== undefined && "success" in refused && !refused.success);
      assert.equal(refused.errors[0]!.path, `$input.${axis}`);
    }
  });

  test("refuses a countersteer past the column's lock", () => {
    // A 90-degree lock at ratio 15 leaves 6 degrees of road wheel.
    const refused = prepareVehicleSlides({ ...CAR, lock: 90 }, STRAIGHT, [SLIDE]);
    assert.ok(refused !== undefined && "success" in refused && !refused.success);
    assert.equal(refused.errors[0]!.path, "$input.slips[0].angle");
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Reports a malformed ramp and a separate slide whose countersteer exceeds the rig's lock.
   * @evidence contracts/development/testing.md#independent-expectations The disjoint intervals identify different authored paths and neither prevents inspecting the other.
   */
  test("reports input and physical failures from separate slides", () => {
    const refused = prepareVehicleSlides({ ...CAR, lock: 90 }, STRAIGHT, [
      { ...SLIDE, from: 1, to: 2, ramp: -1 },
      SLIDE,
    ]);
    assert.ok(refused !== undefined && "success" in refused && !refused.success);
    assert.deepEqual(refused.errors.map(({ path }) => path), [
      "$input.slips[0]",
      "$input.slips[1].angle",
    ]);
  });

  test("reads the trajectory only while preparing", () => {
    const { trajectory, reads } = counted();
    const { frame, factor } = slides([SLIDE], trajectory);
    const prepared = { ...reads };
    assert.ok(prepared.at > 0);
    const wheel = factor({ x: 0.75, y: 0, z: 1.35 }, () => 1);
    // Repeated, reversed and interleaved distances.
    for (const s of [8, 4.5, 8, 11.5, 5]) {
      frame(s);
      wheel(state(s));
    }
    assert.deepEqual(reads, prepared);
  });
});
