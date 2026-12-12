import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBowViolinParams } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanBowViolin } from "./prepareHumanBowViolin";
import { readMotionFinding } from "../test/motions/readMotionFinding";

const PARAMS: IAutoMovieMotionHumanBowViolinParams = {
  bow: "bow",
  violin: "violin",
  string: "string1",
  direction: "down",
  duration: 0.8,
};

describe("prepareHumanBowViolin", () => {
  test("refuses an unheld bow, a two-handed bow hold, a non-positive stroke duration, or an undeclared violin", async () => {
    const body = await humanFixtureBody("m-average");

    assert.equal(readMotionFinding(prepareHumanBowViolin(motionActionContext(body, PARAMS))).axis, "bow");
    const shared: ReturnType<typeof prepareHumanBowViolin> = prepareHumanBowViolin(motionActionContext(body, PARAMS, {
      holds: { left: "bow", right: "bow" },
    }));
    assert.equal(readMotionFinding(shared).axis, "bow holders");
    const instant: ReturnType<typeof prepareHumanBowViolin> = prepareHumanBowViolin(motionActionContext(
      body,
      { ...PARAMS, duration: 0 },
      { holds: { right: "bow" } },
    ));
    assert.equal(readMotionFinding(instant).axis, "duration");
    const missing: ReturnType<typeof prepareHumanBowViolin> = prepareHumanBowViolin(
      motionActionContext(body, PARAMS, { holds: { right: "bow" } }),
    );
    assert.equal(missing.success, false);
    assert.equal(missing.value, null);
    assert.equal(readMotionFinding(missing).axis, "violin");
  });
});
