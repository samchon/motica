import assert from "node:assert/strict";
import { test } from "vitest";

import { admitTop } from "./admitTop";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { readMotionFinding } from "../../test/motions/readMotionFinding";

async function fixture(): Promise<IAutoMovieMotionHumanActionContext> {
  return motionActionContext(await humanFixtureBody("m-average"), {});
}

test("admits a top ahead within the hip height and up to half its height", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = await fixture();
  for (const top of [
    { near: 0.4, height: 0.3 },
    { near: 1, height: 0.5 },
  ])
    assert.ok(admitTop(context, top, 1, "vault").success);
});

test("refuses a top behind, beyond the hip height, flush or above half the hip", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = await fixture();
  for (const top of [
    { near: 0, height: 0.3 },
    { near: 1.01, height: 0.3 },
    { near: 0.4, height: 0 },
    { near: 0.4, height: 0.51 },
  ]) {
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(admitTop(context, top, 1, "vault"));
    assert.deepEqual([finding.kind, finding.axis, finding.value], ["affordance", "over.point", "vault"], JSON.stringify(top));
  }
});
