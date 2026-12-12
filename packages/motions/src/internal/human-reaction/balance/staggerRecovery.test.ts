import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanStagger } from "@automovie/interface";

import { staggerRecovery } from "./staggerRecovery";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";

test("refuses a push with no positive speed as a typed parameter refusal (regression)", async (): Promise<void> => {
  const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");
  // Before the fix a generic Error was thrown, which callers cannot locate.
  for (const speed of [0, -0.4]) {
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStagger.IParams> = motionActionContext(body, { speed });
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(staggerRecovery(context));
    assert.deepEqual([finding.kind, finding.axis], ["parameter", "speed"], String(speed));
  }
});
