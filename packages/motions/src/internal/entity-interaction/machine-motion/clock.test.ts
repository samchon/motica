import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionProp } from "@automovie/interface";

import { fixtureEntities } from "../../test/motions/fixtureEntities";
import { clock } from "./clock";

describe("clock", () => {
  test("cues each tick when it settles", () => {
    assert.deepEqual(run().value.instants, [
      { name: "tick1", time: 10.1 },
      { name: "tick2", time: 11.1 },
    ]);
  });

  test("steps the hand by minimum jerk and holds it between steps", () => {
    const { value: plan } = run();
    for (const [second, degrees] of [
      [12, 12],
      [9, 0],
      [10.8, 6],
      [10.05, 3],
      [11.1, 12],
    ] as const)
      assert.ok(Math.abs(plan.pose(second).travels.spindle! - degrees) < 1e-9, `${second} s`);
  });
});

/** A second hand stepping six degrees at 10 s and 11 s. */
function run(): Extract<IAutoMovieMotionProp.IArticulateResult<"frame" | "spindle">, { success: true }> {
  const result = clock({
    entity: fixtureEntities.turntable(),
    placement: fixtureEntities.ORIGIN,
    motor: "spindle",
    ticks: [
      { start: 10, end: 10.1, from: 0, to: 6 },
      { start: 11, end: 11.1, from: 6, to: 12 },
    ],
  });
  if (!result.success) throw new Error(`${result.errors[0]!.axis}: ${result.errors[0]!.reason}`);
  return result;
}
