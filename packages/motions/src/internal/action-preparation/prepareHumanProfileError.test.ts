import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineMotionProfile } from "@automovie/engine";
import type { IAutoMovieMotionProfile } from "@automovie/interface";

import { prepareHumanProfileError } from "./prepareHumanProfileError";

/**
 * A half sine over 1 s, which no quintic matches between knots; the profile
 * record only names it, since the error reads the plan's states alone.
 */
const SINE: IAutoMovieMotionProfile.IPlan = {
  profile: { type: "minimum-jerk", from: 0, to: 0, start: 0, end: 1 },
  start: 0,
  end: 1,
  at: (t: number): IAutoMovieMotionProfile.IState => ({
    value: Math.sin(Math.PI * t),
    rate: Math.PI * Math.cos(Math.PI * t),
    acceleration: -Math.PI * Math.PI * Math.sin(Math.PI * t),
  }),
};

test("reads no error where the keyed quintic reproduces the plan", () => {
  // A minimum-jerk move is itself a quintic, so any knots reproduce it.
  const planned: ReturnType<typeof AutoMovieEngineMotionProfile.prepare> = AutoMovieEngineMotionProfile.prepare({
    type: "minimum-jerk",
    from: 0,
    to: 2,
    start: 0,
    end: 1,
  });
  assert.ok(planned.success);
  const plan: IAutoMovieMotionProfile.IPlan = planned.value;
  const error = prepareHumanProfileError(plan, 0.01)([0, 0.5, 1]);
  for (const t of [0, 0.1, 0.3, 0.5, 0.77, 1]) assert.ok(error(t) < 1e-9, `t=${t}: ${error(t)}`);
});

test("reads the keyed curve's miss between knots as a share of the bound", () => {
  const error = prepareHumanProfileError(SINE, 1)([0, 1]);
  assert.ok(error(0) < 1e-9);
  assert.ok(error(1) < 1e-9);
  const middle: number = error(0.5);
  assert.ok(middle > 1e-3, `${middle}`);
  assert.ok(Math.abs(prepareHumanProfileError(SINE, 2)([0, 1])(0.5) - middle / 2) < 1e-12);
});

test("reads a smaller miss on finer knots", () => {
  const coarse: number = prepareHumanProfileError(SINE, 1)([0, 1])(0.25);
  const fine: number = prepareHumanProfileError(SINE, 1)([0, 0.5, 1])(0.25);
  assert.ok(fine < coarse, `${fine} >= ${coarse}`);
});
