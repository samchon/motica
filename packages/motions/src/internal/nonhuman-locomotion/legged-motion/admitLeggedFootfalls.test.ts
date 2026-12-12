import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type {
  IAutoMovieErrorRange,
  IAutoMovieGaitTable,
  IAutoMovieMotionLegged,
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";

import { admitLeggedFootfalls } from "./admitLeggedFootfalls";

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

/** The admitted trajectory plan. */
function prepared(
  result: IAutoMovieMotionTrajectory.IResult,
): IAutoMovieMotionTrajectory.IPlan {
  assert.ok(result.success, !result.success ? result.errors[0]!.reason : undefined);
  return result.value;
}

const TRAJECTORY: IAutoMovieMotionTrajectory.IPlan = prepared(
  AutoMovieEngineMotionTrajectoryPlanner.plan(line),
);

describe("admitLeggedFootfalls", () => {
  test("admits a trajectory of legs, a positive body and ordered cues", () => {
    assert.equal(
      admitLeggedFootfalls<Gait, "foot">({
        table,
        body: { ...body, tempo: -1 },
        trajectory: TRAJECTORY,
        cues: [
          { start: 0, end: 1, gait: "walk" },
          { start: 1, end: 2, gait: "walk" },
        ],
        transition: { direct: 1, dissociating: 0.5 },
      }),
      null,
    );
  });

  test("reports why a trajectory has no stride speed profile", () => {
    const cases = [
      {
        trajectory: AutoMovieEngineMotionTrajectoryPlanner.timed([
          { time: 0, x: 0, z: 0 },
          { time: 1, x: 0, z: 1 },
        ]),
        axis: "trajectory",
        value: "timed",
      },
      {
        trajectory: AutoMovieEngineMotionTrajectoryPlanner.plan({
          ...line,
          startSpeed: 0,
          endSpeed: 0,
          acceleration: 1,
          deceleration: 1,
          jerk: 2,
        }),
        axis: "trajectory.jerk",
        value: 2,
      },
    ] as const;
    for (const { trajectory, axis, value } of cases) {
      const result = admitLeggedFootfalls<Gait, "foot">({
        table,
        body,
        trajectory: prepared(trajectory),
      });
      assert.ok(result !== null);
      assert.deepEqual([result.axis, result.value, result.feasible], [axis, value, null]);
    }
  });

  test("requires a backward gait to back in", () => {
    const result = admitLeggedFootfalls<Gait, "foot">({
      table,
      body,
      trajectory: prepared(
        AutoMovieEngineMotionTrajectoryPlanner.plan({
          ...line,
          legs: [{ kind: "straight", length: 3, reverse: true }],
        }),
      ),
    });
    assert.ok(result !== null);
    assert.deepEqual([result.axis, result.value], ["trajectory.legs[0].reverse", true]);
  });

  test("bounds the body's heights, tempo and, for a mass rule, mass, with their ranges", () => {
    const mass: Props["table"] = {
      ...table,
      order: ["walk", "back"],
      gaits: {
        ...table.gaits,
        back: {
          ...walking,
          change: { type: "mass", speed: 2, mass: 40, exponent: 0.2 },
        },
      },
    };
    const cases: [Props["table"], Props["body"], string, IAutoMovieErrorRange][] = [
      [table, { ...body, withers: 0 }, "body.withers", { kind: "range", minimum: 0, maximum: null, unit: "m" }],
      [table, { ...body, hip: -1 }, "body.hip", { kind: "range", minimum: 0, maximum: null, unit: "m" }],
      [table, { ...body, tempo: 1.5 }, "body.tempo", { kind: "range", minimum: -1, maximum: 1, unit: "" }],
      [table, { ...body, tempo: -2 }, "body.tempo", { kind: "range", minimum: -1, maximum: 1, unit: "" }],
      [mass, body, "body.mass", { kind: "range", minimum: 0, maximum: null, unit: "kg" }],
      [mass, { ...body, mass: 0 }, "body.mass", { kind: "range", minimum: 0, maximum: null, unit: "kg" }],
    ];
    for (const [t, b, axis, feasible] of cases) {
      const result = admitLeggedFootfalls<Gait, "foot">({ table: t, body: b, trajectory: TRAJECTORY });
      assert.ok(result !== null, axis);
      assert.deepEqual([result.axis, result.feasible], [axis, feasible]);
    }
    assert.equal(
      admitLeggedFootfalls<Gait, "foot">({ table: mass, body: { ...body, mass: 30 }, trajectory: TRAJECTORY }),
      null,
    );
  });

  test("requires a planted limb", () => {
    const result = admitLeggedFootfalls<Gait, "foot">({
      table: { ...table, limbs: [] },
      body,
      trajectory: TRAJECTORY,
    });
    assert.ok(result !== null);
    assert.equal(result.axis, "table.limbs");
  });

  test("pinpoints an absent gait, an empty window or an overlapping window in the cue list", () => {
    const cases: readonly {
      cues: NonNullable<Props["cues"]>;
      axis: string;
    }[] = [
      { cues: [{ start: 0, end: 1, gait: "missing" }], axis: "cues[0].gait" },
      { cues: [{ start: 1, end: 1, gait: "walk" }], axis: "cues[0].to" },
      {
        cues: [
          { start: 0, end: 2, gait: "walk" },
          { start: 1, end: 3, gait: "walk" },
        ],
        axis: "cues[1].from",
      },
    ];
    for (const { cues, axis } of cases) {
      const result = admitLeggedFootfalls<Gait, "foot">({ table, body, trajectory: TRAJECTORY, cues });
      assert.ok(result !== null);
      assert.equal(result.axis, axis);
    }
  });

  test("requires a positive number of strides for each change", () => {
    for (const field of ["direct", "dissociating"] as const) {
      const result = admitLeggedFootfalls<Gait, "foot">({
        table,
        body,
        trajectory: TRAJECTORY,
        transition: { [field]: 0 },
      });
      assert.ok(result !== null);
      assert.deepEqual([result.axis, result.feasible], [
        `transition.${field}`,
        { kind: "range", minimum: 0, maximum: null, unit: "strides" },
      ]);
    }
  });
});
