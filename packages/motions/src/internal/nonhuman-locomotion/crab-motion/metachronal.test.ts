import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionCycle } from "@automovie/interface";

import type { AutoMovieMotionCrab } from "../../../legged/AutoMovieMotionCrab";
import { metachronal } from "./metachronal";

/** Four pairs, front first, on a two-hertz clock from 3 to 5 s entered an eighth in. */
const WAVE: AutoMovieMotionCrab.IMetachronal = {
  pairs: [
    { left: "L1", right: "R1" },
    { left: "L2", right: "R2" },
    { left: "L3", right: "R3" },
    { left: "L4", right: "R4" },
  ],
  start: 3,
  end: 5,
  frequency: 2,
  offset: 0.125,
  duty: 0.75,
  lag: 0.125,
  opposition: 0.375,
};

describe("metachronal", () => {
  test("steps from the hind pair forward, each right side its opposition behind", () => {
    const plan: IAutoMovieMotionCycle.IPlanned = planned(WAVE);
    assert.equal(plan.name, "stride");
    // The hind left touches down first; each pair forward lags an eighth.
    assert.deepEqual(
      plan.footfalls(3).map(({ effector, touchdown, duty }) => [effector, touchdown, duty]),
      [
        ["L1", 0.375, 0.75],
        ["R1", 0.75, 0.75],
        ["L2", 0.25, 0.75],
        ["R2", 0.625, 0.75],
        ["L3", 0.125, 0.75],
        ["R3", 0.5, 0.75],
        ["L4", 0, 0.75],
        ["R4", 0.375, 0.75],
      ],
    );
  });

  test("enters the stride clock at its offset and holds it outside the window", () => {
    const plan: IAutoMovieMotionCycle.IPlanned = planned(WAVE);
    // Two strides a second from an eighth: phase 0.375 falls at 3.125 s.
    assert.equal(plan.when(0.375), 3.125);
    assert.equal(plan.phase(3.125), 0.375);
    assert.deepEqual([plan.phase(2), plan.phase(6)], [0.125, 0.125]);
    assert.deepEqual([plan.period(2), plan.period(6)], [Infinity, Infinity]);
    assert.equal(plan.period(4), 0.5);
  });

  test("passes the cycle's refusal of a full turn of opposition through", () => {
    assert.ok(metachronal({ ...WAVE, opposition: 0.999 }).success);
    const refused: AutoMovieMotionCrab.IResult = metachronal({ ...WAVE, opposition: 1 });
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]?.axis, "opposition");
  });
});

/** The admitted plan of a wave. */
function planned(props: AutoMovieMotionCrab.IMetachronal): IAutoMovieMotionCycle.IPlanned {
  const result: AutoMovieMotionCrab.IResult = metachronal(props);
  assert.ok(result.success);
  return result.value;
}
