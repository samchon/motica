import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBase } from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { baseMeasureRise } from "./baseMeasureRise";

describe("baseMeasureRise", () => {
  test("measures a unit-ratio rise as 2.0 s at neutral pace, scales inversely with pace, and fixes seat-off at 0.36", async () => {
    const context = motionActionContext(await humanFixtureBody("m-average"), {});
    assert.equal(context.entry.base.kind, "standing");

    // Janssen et al. (2002): 2 * (1 + 0.6 * (1 - 1)) = 2.0 s; McDonald et al. (2025): seatOff = 0.36.
    const neutral: IAutoMovieMotionHumanBase.IRiseMeasure = requireMotionValue(baseMeasureRise(context, {}));
    assert.ok(Math.abs(neutral.rise - 2) <= 1e-12);
    assert.ok(Math.abs(neutral.seatOff - 0.36) <= 1e-12);

    const brisk: IAutoMovieMotionHumanBase.IRiseMeasure = requireMotionValue(baseMeasureRise(context, {
      manner: { pace: 2 },
    }));
    assert.ok(Math.abs(brisk.rise - 1) <= 1e-12);
    assert.ok(Math.abs(brisk.seatOff - 0.36) <= 1e-12);
  });
});
