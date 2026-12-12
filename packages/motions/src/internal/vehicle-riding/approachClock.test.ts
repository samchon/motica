import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { approachClock } from "./approachClock";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("vehicle-riding/approachClock", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});

  test("sequences fixed approach and named ride cue on the clock", () => {
    const phases = requireMotionValue(approachClock(context, 0.4, 2.0, "ride"));
    assert.ok(Math.abs(phases.time("approach") - 0) < 1e-12);
    assert.ok(Math.abs(phases.time("ride") - 0.4) < 1e-12);
    assert.ok(Math.abs(phases.end - 2.4) < 1e-12);
  });

  test("refuses non-positive approach or duration on their respective axes", () => {
    for (const [approach, duration, axis] of [[0, 1, "approach"], [0.5, -1, "duration"]] as const) {
      const refused = approachClock(context, approach, duration, "ride");
      assert.equal(refused.success, false);
      assert.equal(refused.value, null);
      assert.equal(refused.errors[0]?.axis, axis);
    }
  });
});
