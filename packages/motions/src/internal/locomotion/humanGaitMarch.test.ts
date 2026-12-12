import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGait,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { humanGaitMarch } from "./humanGaitMarch";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** Four 30-inch paces. */
const TO = { x: 0, y: 0, z: 3.048 };

describe("humanGaitMarch", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  test("strikes heels one beat of the regulation's cadence apart", () => {
    for (const [params, beat] of [
      // Quick time, 120 steps a minute.
      [{ to: TO }, 0.5],
      // British ordinary time, 75 steps a minute.
      [{ to: TO, regulation: "british1792" }, 0.8],
    ] as const) {
      const times: number[] = strikes(march(params, "drill"));
      assert.ok(times.length >= 3, `${times}`);
      for (let i = 1; i < times.length; ++i)
        assert.ok(Math.abs(times[i]! - times[i - 1]! - beat) <= 1e-9, `${beat} s: ${times}`);
    }
  });

  test("keeps the called strikes, duration and end root whatever the take's seed", () => {
    const first: IAutoMovieMotionHumanActionPlan = march({ to: TO }, "quick-a");
    const second: IAutoMovieMotionHumanActionPlan = march({ to: TO }, "quick-b");
    assert.deepEqual(strikes(second), strikes(first));
    assert.equal(second.end, first.end);
    assert.deepEqual(second.posture(second.end).root, first.posture(first.end).root);
  });

  test("reads the same root at a second however the plan is sought", () => {
    const plan: IAutoMovieMotionHumanActionPlan = march({ to: TO }, "quick-a");
    const shares: number[] = [0.25, 0.5, 0.75];
    const forward = shares.map((share: number) => plan.posture(plan.end * share).root);
    assert.deepEqual(
      [0.75, 0.25, 0.5, 0.25].map((share: number) => plan.posture(plan.end * share).root),
      [forward[2], forward[0], forward[1], forward[0]],
    );
  });

  function march(params: IAutoMovieMotionHumanGait.IMarch, seed: string): IAutoMovieMotionHumanActionPlan {
    return requireMotionValue(humanGaitMarch.plan(motionActionContext(body, params, { seed })));
  }
});

/** The plan's heel strike seconds, ascending. */
function strikes(plan: IAutoMovieMotionHumanActionPlan): number[] {
  return plan.events
    .filter(({ name }) => /HeelStrike\d+$/.test(name))
    .map(({ time }) => time)
    .sort((a, b) => a - b);
}
