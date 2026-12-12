import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type {
  IAutoMovieGaitTable,
  IAutoMovieMotionLegged,
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";

import { prepareLeggedTableReading } from "../leggedTable-operations/prepareLeggedTableReading";
import { planFootfalls } from "./planFootfalls";

type Gait = "walk" | "back" | "missing";
type Props = IAutoMovieMotionLegged.IProps<Gait, "foot", "support">;

const walking: IAutoMovieGaitTable.IGait<"foot", "support"> = {
  rows: [
    { speed: 1, stride: 1, deviation: 0, stance: 0.5 },
    { speed: 2, stride: 1, deviation: 0, stance: 0.5 },
  ],
  phases: { foot: 0 },
  bob: 0,
  nod: { range: 0, timing: "bob" },
  fold: { support: 0 },
  lift: { support: 0 },
};
const table: Props["table"] = {
  limbs: [{ effector: "foot", pair: "support", side: "left" }],
  order: ["walk"],
  gaits: { walk: walking, back: walking },
  reference: 1,
  hysteresis: 0,
  follow: { support: 0 },
};
const body: Props["body"] = { withers: 1, hip: 1 };
const line: IAutoMovieMotionTrajectory.ITrajectory = {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 3 }],
  cruise: 1,
  startSpeed: 1,
  endSpeed: 1,
};

/** The footfalls of a plan, read from its own table. */
function footfalls(props: Props): ReturnType<typeof planFootfalls<Gait, "foot">> {
  return planFootfalls(props, prepareLeggedTableReading(props));
}

/** The admitted trajectory plan. */
function prepared(
  result: IAutoMovieMotionTrajectory.IResult,
): IAutoMovieMotionTrajectory.IPlan {
  assert.ok(result.success, !result.success ? result.errors[0]!.reason : undefined);
  return result.value;
}

describe("planFootfalls", () => {
  test("returns the admission's refusal before planning anything", () => {
    const result = footfalls({
      table,
      body: { ...body, withers: 0 },
      trajectory: prepared(AutoMovieEngineMotionTrajectoryPlanner.plan(line)),
    });
    assert.ok(!result.success);
    assert.equal(result.axis, "body.withers");
  });

  test("requires a backward gait and refuses a conflicting reverse cue", () => {
    const trajectory = prepared(
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        ...line,
        legs: [{ kind: "straight", length: 3, reverse: true }],
      }),
    );
    const missing = footfalls({ table, body, trajectory });
    assert.ok(!missing.success);
    assert.equal(missing.axis, "trajectory.legs[0].reverse");

    const conflict = footfalls({
      table: { ...table, backward: "back" },
      body,
      trajectory,
      cues: [{ start: 0, end: 3, gait: "walk" }],
    });
    assert.ok(!conflict.success);
    assert.equal(conflict.axis, "cues[0].gait");
  });

  test("reports the available gait range when the trajectory is too fast", () => {
    const trajectory = prepared(
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        ...line,
        cruise: 3,
        startSpeed: 3,
        endSpeed: 3,
      }),
    );
    const result = footfalls({ table, body, trajectory });
    assert.ok(!result.success);
    assert.equal(result.axis, "trajectory.speed");
    assert.deepEqual(result.feasible, {
      kind: "range",
      minimum: 1,
      maximum: 2,
      unit: "m/s",
    });
  });

  test("publishes each stride with its footfalls and a clock that turns once a stride", () => {
    const result = footfalls({
      table,
      body,
      trajectory: prepared(AutoMovieEngineMotionTrajectoryPlanner.plan(line)),
    });
    assert.ok(result.success, !result.success ? result.reason : undefined);
    const { cycle, strides, stances } = result.value;
    // 3 m at 1 m/s in 1 m strides, a stride starting each second.
    assert.deepEqual(
      strides.map((stride) => [stride.index, stride.start]),
      [[0, 0], [1, 1], [2, 2], [3, 3]],
    );
    for (const stride of strides) {
      assert.deepEqual(stride.pairs, []);
      assert.deepEqual(stride.footfalls, [{ effector: "foot", touchdown: 0, duty: 0.5 }]);
      assert.equal(cycle.footfalls(stride.start), stride.footfalls);
      assert.ok(Math.abs(cycle.turns(stride.start) - stride.index) <= 1e-12);
    }
    assert.ok(stances.length >= 3);
  });
});
