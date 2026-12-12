import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionTrajectoryPlanner,
} from "@automovie/engine";
import type { IAutoMovieMotionCycle } from "@automovie/interface";

import type { ILeggedStride } from "../leggedStrides-operations/ILeggedStride";
import { prepareLeggedStanceWhen } from "./prepareLeggedStanceWhen";

type Gait = "walk" | "trot";

/** A 4 m straight at a steady 1 m/s, which ends moving at 4 s. */
const PLAN = (() => {
  const planned = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 4 }],
    cruise: 1,
    startSpeed: 1,
    endSpeed: 1,
  });
  assert.ok(planned.success);
  return planned.value;
})();

/** A gait's clock of strides `length` metres long, counting its reads at the end. */
function clock(length: number): {
  cycle: IAutoMovieMotionCycle.IPlannedDistance;
  ends: { count: number };
} {
  const result = AutoMovieEngineMotionCycle.prepareFromDistance({
    name: "gait",
    profile: PLAN.profile!,
    strides: [{ speed: 1, length }],
  });
  assert.ok(result.success);
  const cycle = result.value;
  const ends = { count: 0 };
  return {
    ends,
    cycle: {
      ...cycle,
      periodAtEnd: (): number => {
        ++ends.count;
        return cycle.periodAtEnd();
      },
    },
  };
}

function stride(
  index: number,
  gait: Gait,
  cycle: IAutoMovieMotionCycle.IPlannedDistance,
): ILeggedStride<Gait> {
  return {
    index,
    start: index,
    end: index + 1,
    gait,
    lead: "left",
    cycle,
    base: index,
    span: 1,
    slots: [],
    settled: 0,
    speed: 1,
    departs: false,
  };
}

describe("prepareLeggedStanceWhen", () => {
  test("reads the stride's clock within the trajectory", () => {
    const { cycle } = clock(2);
    const when = prepareLeggedStanceWhen([stride(0, "walk", cycle)], 4, true);
    // 2 m strides at 1 m/s: a turn every 2 s.
    for (const turn of [0, 0.5, 1.25, 2]) assert.equal(when(stride(0, "walk", cycle), turn), turn * 2);
  });

  test("runs a clock on at its period at a moving end, and never past a stopping one", () => {
    const { cycle } = clock(2);
    const moving = prepareLeggedStanceWhen([stride(0, "walk", cycle)], 4, true);
    // 2 turns at 4 s, then 2 s a turn.
    assert.equal(moving(stride(0, "walk", cycle), 3), 6);
    assert.equal(moving(stride(0, "walk", cycle), 2.25), 4.5);
    const stopping = prepareLeggedStanceWhen([stride(0, "walk", cycle)], 4, false);
    assert.equal(stopping(stride(0, "walk", cycle), 3), Infinity);
  });

  test("reads each gait's clock at the end once, while preparing, and never while sampled", () => {
    const walk = clock(2);
    const trot = clock(1);
    const strides = [
      stride(0, "walk", walk.cycle),
      stride(1, "walk", walk.cycle),
      stride(2, "trot", trot.cycle),
      stride(3, "walk", walk.cycle),
    ];
    const when = prepareLeggedStanceWhen(strides, 4, true);
    assert.deepEqual([walk.ends.count, trot.ends.count], [1, 1]);
    const sampled: number[] = [];
    for (const turn of [9, 2.5, 9, 0.5, 7, 3])
      for (const s of strides) sampled.push(when(s, turn));
    assert.deepEqual([walk.ends.count, trot.ends.count], [1, 1]);
    // Each clock runs on from its own turns at the end: walk 2 at 4 s, 2 s a
    // turn; trot 4 at 4 s, 1 s a turn.
    assert.equal(when(strides[0]!, 9), 4 + 7 * 2);
    assert.equal(when(strides[2]!, 9), 4 + 5 * 1);
    assert.equal(sampled.length, 24);
  });

  test("reads no clock at the end for a trajectory that stops", () => {
    const walk = clock(2);
    prepareLeggedStanceWhen([stride(0, "walk", walk.cycle)], 4, false)(
      stride(0, "walk", walk.cycle),
      9,
    );
    assert.equal(walk.ends.count, 0);
  });
});
