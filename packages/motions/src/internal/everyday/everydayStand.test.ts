import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPrepared, IAutoMovieMotionHumanStand } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { everydayStand } from "./everydayStand";

describe("everydayStand", (): void => {
  test("holds for the authored seconds, 1.5 when absent", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [params, hold] of [
      [{}, 1.5],
      [{ hold: 3 }, 3],
      [{ hold: 0.2 }, 0.2],
    ] as const) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(everydayStand(motionActionContext<IAutoMovieMotionHumanStand.IParams>(body, params), "left"));
      assert.ok(nclose(motion.end, hold), `${motion.end} for ${hold}`);
    }
  });

  test("refuses a hold that is not positive on its axis", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const hold of [0, -1]) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
        everydayStand(motionActionContext<IAutoMovieMotionHumanStand.IParams>(body, { hold }), "right"),
      );
      assert.equal(refusal.axis, "hold");
    }
  });
});
