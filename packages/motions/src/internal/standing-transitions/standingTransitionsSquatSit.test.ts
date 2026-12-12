import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { standingTransitionCueSeconds as second } from "../test/motions/everyday/standingTransitionCueSeconds";
import { standingTransitionsSquatSit } from "./standingTransitionsSquatSit";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("standingTransitionsSquatSit", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const squat: IAutoMovieMotionHumanPrepared = requireMotionValue(standingTransitionsSquatSit(motionActionContext(body, {})));

  test("admits its lowest pose as the decisive one and holds it three seconds before rising", () => {
    assert.equal(squat.decisive, "lowest");
    assert.ok(nclose(second(squat, "ascend") - second(squat, "lowest"), 3));
  });

  test("lets a kneel interrupt only while the squat is held", () => {
    assert.deepEqual(squat.interrupts.kneel?.[0]?.window, { start: "lowest", end: "ascend" });
  });
});
