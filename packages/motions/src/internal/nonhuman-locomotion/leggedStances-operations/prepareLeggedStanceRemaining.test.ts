import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionCycle, AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieMotionCycle } from "@automovie/interface";

import type { ILeggedStride } from "../leggedStrides-operations/ILeggedStride";
import type { ILeggedTableSlot } from "../leggedTable-operations/ILeggedTableSlot";
import { prepareLeggedStanceRemaining } from "./prepareLeggedStanceRemaining";

/** A clock of strides `length` metres long along a steady 1 m/s straight of 20 m. */
function clock(length: number): IAutoMovieMotionCycle.IPlannedDistance {
  const planned = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 20 }],
    cruise: 1,
    startSpeed: 1,
    endSpeed: 1,
  });
  assert.ok(planned.success);
  const cycle = AutoMovieEngineMotionCycle.prepareFromDistance({
    name: "walk",
    profile: planned.value.profile!,
    strides: [{ speed: 1, length }],
  });
  assert.ok(cycle.success);
  return cycle.value;
}

/** A clock that turns once every 2 s. */
const CYCLE: IAutoMovieMotionCycle.IPlannedDistance = clock(2);

function stride(index: number, base: number, span: number): ILeggedStride<"walk"> {
  return {
    index,
    start: 2 * base,
    end: 2 * (base + span),
    gait: "walk",
    lead: "left",
    cycle: CYCLE,
    base,
    span,
    slots: [],
    settled: 0,
    speed: 1,
    departs: false,
  };
}

function slot(touchdown: number): ILeggedTableSlot {
  return { touchdown, duty: 0.5 };
}

describe("prepareLeggedStanceRemaining", () => {
  test("counts the strides from the clock's place at the stop to the touchdown's", () => {
    // The stop at 3 s falls halfway through stride 1, which spans turns 1 to 2.
    const at = stride(1, 1, 1);
    const remaining = prepareLeggedStanceRemaining((): ILeggedStride<"walk"> => at);
    assert.equal(remaining(stride(2, 2, 1), slot(0.25), 3), 0.75);
    // A lengthened stride places its touchdown by its own span.
    assert.equal(remaining(stride(2, 2, 2), slot(0.5), 3), 0.75);
  });

  test("reads the stop's place on a stride of more than one turn by its span", () => {
    // Stride 1 spans turns 1 to 3; at 3 s the clock is at 1.5, a quarter in.
    const at = stride(1, 1, 2);
    const remaining = prepareLeggedStanceRemaining((): ILeggedStride<"walk"> => at);
    assert.equal(remaining(stride(2, 3, 1), slot(0.5), 3), 1.25);
  });

  test("gives no strides for a touchdown the clock has passed", () => {
    const at = stride(1, 1, 1);
    const remaining = prepareLeggedStanceRemaining((): ILeggedStride<"walk"> => at);
    assert.equal(remaining(stride(1, 1, 1), slot(0.25), 3), 0);
  });

  test("reads the stride in force at the stop", () => {
    const asked: number[] = [];
    const remaining = prepareLeggedStanceRemaining((t: number): ILeggedStride<"walk"> => {
      asked.push(t);
      return stride(1, 1, 1);
    });
    remaining(stride(2, 2, 1), slot(0.25), 3.5);
    assert.deepEqual(asked, [3.5]);
  });
});
