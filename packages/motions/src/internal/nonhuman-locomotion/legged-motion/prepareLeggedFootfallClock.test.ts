import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionCycle, AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieMotionCycle } from "@automovie/interface";

import type { ILeggedStride } from "../leggedStrides-operations/ILeggedStride";
import { prepareLeggedStrideDuring } from "../leggedStrides-operations/prepareLeggedStrideDuring";
import { prepareLeggedFootfallClock } from "./prepareLeggedFootfallClock";

/** A 6 m straight at a steady 1 m/s, which ends moving at 6 s. */
const PLAN = (() => {
  const planned = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 6 }],
    cruise: 1,
    startSpeed: 1,
    endSpeed: 1,
  });
  assert.ok(planned.success);
  return planned.value;
})();

/** A gait's clock of strides `length` metres long. */
function clock(length: number): IAutoMovieMotionCycle.IPlannedDistance {
  const cycle = AutoMovieEngineMotionCycle.prepareFromDistance({
    name: "gait",
    profile: PLAN.profile!,
    strides: [{ speed: 1, length }],
  });
  assert.ok(cycle.success);
  return cycle.value;
}

const WALK = clock(2);
const TROT = clock(1);

/**
 * Two 2 m walk strides from 0 s to 4 s, then a trot stride lengthened to 1.5
 * turns from 4 s to 5.5 s, then a last trot stride that ends with the
 * trajectory.
 */
const STRIDES: ILeggedStride<"walk" | "trot">[] = [
  { index: 0, start: 0, end: 2, gait: "walk", lead: "left", cycle: WALK, base: 0, span: 1, slots: [], settled: 0, speed: 1, departs: false },
  { index: 1, start: 2, end: 4, gait: "walk", lead: "left", cycle: WALK, base: 1, span: 1, slots: [], settled: 0, speed: 1, departs: false },
  { index: 2, start: 4, end: 5.5, gait: "trot", lead: "left", cycle: TROT, base: 4, span: 1.5, slots: [], settled: 0, speed: 1, departs: false },
  { index: 3, start: 5.5, end: 6.5, gait: "trot", lead: "left", cycle: TROT, base: 5.5, span: 1, slots: [], settled: 0, speed: 1, departs: false },
];

const FOOTFALLS: IAutoMovieMotionCycle.IFootfall[][] = STRIDES.map((stride) => [
  { effector: "foot", touchdown: stride.index / 10, duty: 0.5 },
]);

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${actual} vs ${expected}`);
}

describe("prepareLeggedFootfallClock", () => {
  const cycle = prepareLeggedFootfallClock(STRIDES, prepareLeggedStrideDuring(STRIDES), FOOTFALLS);

  test("turns once a stride, read inside each stride from its gait's clock", () => {
    for (const [t, turns] of [
      [0, 0],
      [1, 0.5],
      [2, 1],
      [3, 1.5],
      [4, 2],
      // 0.75 of the trot stride's 1.5 turns.
      [4.75, 2.5],
      [5.5, 3],
      [6, 3.5],
    ] as const)
      near(cycle.turns(t), turns);
  });

  test("returns the second of a turn, and none past the last stride of a trajectory that ends moving", () => {
    for (const [turns, t] of [
      [-1, 0],
      [0, 0],
      [0.5, 1],
      [2.5, 4.75],
      [3.5, 6],
    ] as const)
      near(cycle.when(turns), t);
    assert.equal(cycle.when(4.5), Infinity);
  });

  test("states the period of a turn as the gait's period times the stride's span", () => {
    near(cycle.period(1), 2);
    near(cycle.period(4.5), 1.5);
    near(cycle.period(5.75), 1);
  });

  test("reads the footfalls of the stride in progress", () => {
    for (const [t, index] of [
      [-1, 0],
      [1.9, 0],
      [2, 1],
      [5, 2],
      [9, 3],
    ] as const)
      assert.equal(cycle.footfalls(t), FOOTFALLS[index]);
  });

  test("reads the stride in progress from the lookup it is given", () => {
    const asked: number[] = [];
    const during = prepareLeggedStrideDuring(STRIDES);
    const counted = prepareLeggedFootfallClock(
      STRIDES,
      (t: number) => {
        asked.push(t);
        return during(t);
      },
      FOOTFALLS,
    );
    asked.length = 0;
    counted.footfalls(5);
    counted.period(1);
    assert.deepEqual(asked, [5, 1]);
  });
});
