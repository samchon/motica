import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionCycle, AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieMotionCycle } from "@automovie/interface";

import type { ILeggedStride } from "../leggedStrides-operations/ILeggedStride";
import type { ILeggedTableSlot } from "../leggedTable-operations/ILeggedTableSlot";
import { prepareLeggedTableReading } from "../leggedTable-operations/prepareLeggedTableReading";
import { prepareLeggedStrideFootfalls } from "./prepareLeggedStrideFootfalls";

/** A one-second timed trajectory's plan. */
const TIMED = AutoMovieEngineMotionTrajectoryPlanner.timed([
  { time: 0, x: 0, z: 0 },
  { time: 1, x: 0, z: 1 },
]);
assert.ok(TIMED.success);

const reading = prepareLeggedTableReading<"walk", "a" | "b">({
  table: {
    limbs: [
      { effector: "a", pair: "support", side: "left" },
      { effector: "b", pair: "support", side: "right" },
    ],
    order: ["walk"],
    gaits: {
      walk: {
        rows: [{ speed: 1, stride: 1, deviation: 0, stance: 0.5 }],
        phases: { a: 0, b: 0.5 },
        bob: 0,
        nod: { range: 0, timing: "bob" },
        fold: { support: 0 },
        lift: { support: 0 },
      },
    },
    reference: 1,
    hysteresis: 0,
    follow: { support: 0 },
  },
  body: { withers: 1, hip: 1 },
  trajectory: TIMED.value,
});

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

const CYCLE: IAutoMovieMotionCycle.IPlannedDistance = clock(1);

function stride(...slots: [number, number][]): ILeggedStride<"walk"> {
  return {
    index: 0,
    start: 0,
    end: 1,
    gait: "walk",
    lead: "left",
    cycle: CYCLE,
    base: 0,
    span: 1,
    slots: slots.map(([touchdown, duty]): ILeggedTableSlot => ({ touchdown, duty })),
    settled: 0,
    speed: 1,
    departs: false,
  };
}

describe("prepareLeggedStrideFootfalls", () => {
  test("states each limb's touchdown as a ratio in [0, 1) and keeps its duty, in the table's order", () => {
    const footfalls = prepareLeggedStrideFootfalls(reading);
    const expected: IAutoMovieMotionCycle.IFootfall[] = [
      { effector: "a", touchdown: 0.25, duty: 0.6 },
      { effector: "b", touchdown: 0.75, duty: 0.4 },
    ];
    // A touchdown a whole stride on, or one before the stride, wraps.
    for (const [a, b] of [
      [0.25, 0.75],
      [1.25, -0.25],
    ] as const)
      assert.deepEqual(footfalls(stride([a, 0.6], [b, 0.4])), expected);
  });

  test("places a touchdown at the stride's start at 0, not 1", () => {
    const footfalls = prepareLeggedStrideFootfalls(reading);
    const [a, b] = footfalls(stride([1, 0.5], [0, 0.5]));
    assert.deepEqual([a!.touchdown, b!.touchdown], [0, 0]);
  });
});
