import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieGaitTable, IAutoMovieMotionLegged } from "@automovie/interface";

import type { ILeggedTableSlot } from "./ILeggedTableSlot";
import { LEGGED_TOGETHER } from "./LEGGED_TOGETHER";
import { prepareLeggedTableReading } from "./prepareLeggedTableReading";
import { readLeggedTablePairs } from "./readLeggedTablePairs";

/** A one-second timed trajectory's plan. */
const TIMED = AutoMovieEngineMotionTrajectoryPlanner.timed([
  { time: 0, x: 0, z: 0 },
  { time: 1, x: 0, z: 1 },
]);
assert.ok(TIMED.success);

type Effector = "lh" | "lf" | "rh" | "rf";

const reading = prepareLeggedTableReading<"walk", Effector>({
  table: {
    limbs: [
      { effector: "lh", pair: "hind", side: "left" },
      { effector: "lf", pair: "fore", side: "left" },
      { effector: "rh", pair: "hind", side: "right" },
      { effector: "rf", pair: "fore", side: "right" },
    ],
    order: ["walk"],
    gaits: {
      walk: {
        rows: [{ speed: 1, stride: 1, deviation: 0, stance: 0.5 }],
        phases: { lh: 0, lf: 0, rh: 0, rf: 0 },
        bob: 0,
        nod: { range: 0, timing: "bob" },
        fold: { fore: 0, hind: 0 },
        lift: { fore: 0, hind: 0 },
      } satisfies IAutoMovieGaitTable.IGait<Effector, string>,
    },
    reference: 1,
    hysteresis: 0,
    follow: { fore: 0, hind: 0 },
  },
  body: { withers: 1, hip: 1 },
  trajectory: TIMED.value,
});

/** Slots touching down at the given turns, in the table's limb order lh, lf, rh, rf. */
function slots(...touchdowns: number[]): ILeggedTableSlot[] {
  return touchdowns.map((touchdown: number): ILeggedTableSlot => ({ touchdown, duty: 0.5 }));
}

function pairs(...touchdowns: number[]): IAutoMovieMotionLegged.IPair<Effector>[] {
  return readLeggedTablePairs(reading, slots(...touchdowns)).map((found) => found.pair);
}

describe("readLeggedTablePairs", () => {
  test("pairs a trot's diagonals with the index of each fore", () => {
    // lh with rf, rh with lf.
    assert.deepEqual(readLeggedTablePairs(reading, slots(0, 0.5, 0.5, 0)), [
      { fore: 1, pair: { type: "diagonal", side: "left", fore: "lf", hind: "rh" } },
      { fore: 3, pair: { type: "diagonal", side: "right", fore: "rf", hind: "lh" } },
    ]);
  });

  test("pairs a pace's laterals", () => {
    assert.deepEqual(pairs(0, 0, 0.5, 0.5), [
      { type: "lateral", side: "left", fore: "lf", hind: "lh" },
      { type: "lateral", side: "right", fore: "rf", hind: "rh" },
    ]);
  });

  test("pairs touchdowns less than TOGETHER apart across the stride's wrap, and none twice TOGETHER apart", () => {
    const near: number = LEGGED_TOGETHER / 4;
    assert.deepEqual(pairs(1 - near, 0.5, 0.25, near), [
      { type: "diagonal", side: "right", fore: "rf", hind: "lh" },
    ]);
    assert.deepEqual(pairs(0, 0.5, 0.75, 2 * LEGGED_TOGETHER), []);
  });

  test("pairs nothing in a four-beat walk", () => {
    assert.deepEqual(pairs(0, 0.25, 0.5, 0.75), []);
  });
});
