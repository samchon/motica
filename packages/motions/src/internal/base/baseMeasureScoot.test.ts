import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanBase } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { baseMeasureScoot } from "./baseMeasureScoot";

describe("baseMeasureScoot", () => {
  test("measures the slide's seconds and the shares the seat bones leave and bear at, and refuses past the planted legs' side reach", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: ReturnType<typeof motionActionContext> = motionActionContext(body, {});
    // 0.6 + |0.1| seconds either way; the buttocks unweight over the first
    // 15 % of the slide and bear fully again over its last 15 %.
    for (const by of [0.1, -0.1]) {
      const measured: IAutoMovieMotionHumanBase.IScootMeasure = requireMotionValue(baseMeasureScoot(context, { by }));
      assert.ok(
        nclose(measured.slide, 0.7, 1e-12) &&
          nclose(measured.seatOff, 0.15, 1e-12) &&
          nclose(measured.seatContact, 0.85, 1e-12),
        `a ${by} m scoot: ${JSON.stringify(measured)}`,
      );
    }
    const limit: number = 0.35 * body.measure.thigh;
    const refusal: IAutoMovieMotionError = readMotionFinding(
      baseMeasureScoot(context, { by: limit + 0.01 }),
    );
    assert.deepEqual([refusal.kind, refusal.axis], ["parameter", "by"]);
  });
});
