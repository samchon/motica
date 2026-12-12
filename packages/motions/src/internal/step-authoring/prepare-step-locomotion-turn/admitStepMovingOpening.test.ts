import assert from "node:assert/strict";
import { test } from "vitest";
import { admitStepMovingOpening } from "./admitStepMovingOpening";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

const occurrence: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject"> = { offset: 2, subject: "walker" };

test("admits a continuing gait placed at the cut itself", () => {
  assert.equal(admitStepMovingOpening(occurrence, 0).success, true);
});

test("refuses a continuing gait that holds in front of the cut", () => {
  for (const opening of [0.25, -0.1]) {
    const refused: ReturnType<typeof admitStepMovingOpening> = admitStepMovingOpening(occurrence, opening);
    assert.equal(refused.success, false);
    assert.equal(refused.value, null);
    const [error] = refused.errors;
    assert.equal(error?.kind, "cut");
    assert.equal(error.axis, "start");
    assert.equal(error.value, opening);
    assert.equal(error.location?.filmTime, 2);
  }
});
