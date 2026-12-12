import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanCrouch } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { everydayCrouch } from "./everydayCrouch";

describe("everydayCrouch", () => {
  test("lengthens by exactly the added hold, descent and ascent unchanged", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const depth of ["partial", "full"] as const) {
      const one = requireMotionValue(everydayCrouch(motionActionContext<IAutoMovieMotionHumanCrouch.IParams>(body, { depth })));
      const three = requireMotionValue(everydayCrouch(motionActionContext<IAutoMovieMotionHumanCrouch.IParams>(body, { depth, hold: 3 })));
      assert.ok(nclose(three.end - one.end, 2), `${depth}: ${three.end} - ${one.end}`);
    }
  });

  test("refuses a negative hold on its axis", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const refusal = readMotionFinding(
      everydayCrouch(motionActionContext<IAutoMovieMotionHumanCrouch.IParams>(body, { hold: -0.5 })),
    );
    assert.equal(refusal.axis, "hold");
  });
});
