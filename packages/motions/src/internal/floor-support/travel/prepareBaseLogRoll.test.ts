import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { prepareBaseLogRoll } from "./prepareBaseLogRoll";
import { readMotionFinding } from "../../test/motions/readMotionFinding";

describe("prepareBaseLogRoll", () => {
  test("refuses an entry that is not lying, naming the side it was asked to roll toward", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const toward of ["left", "right"] as const) {
      const props = { type: "halfTurns", halfTurns: 2, toward } as const;
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
        prepareBaseLogRoll(motionActionContext(body, props), props),
      );
      assert.equal(refusal.kind, "base");
      assert.equal(refusal.axis, "toward");
      assert.equal(refusal.value, toward);
    }
  });
});
