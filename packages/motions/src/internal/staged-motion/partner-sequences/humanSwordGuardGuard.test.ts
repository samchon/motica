import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSwordGuard,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { stageEntry } from "../../test/motions/stageEntry";
import { humanSwordGuardGuard } from "./humanSwordGuardGuard";

test("returns invalid duration and pace as findings before publishing a pose", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const cases: readonly [IAutoMovieMotionHumanSwordGuard.IParams, string][] = [
    [{ duration: -1 }, "duration"],
    [{ manner: { pace: 0 } }, "manner.pace"],
  ];
  for (const [params, axis] of cases) {
    const plan: ReturnType<typeof humanSwordGuardGuard.plan> =
      humanSwordGuardGuard.plan(motionActionContext(body, params, { offset: 4, posture: stageEntry() }));
    assert.equal(plan.success, false);
    assert.equal(plan.value, null);
    assert.deepEqual(plan.errors.map((error: IAutoMovieMotionError): string => error.axis), [axis]);
    assert.equal(plan.errors[0]?.location?.filmTime, 4);
  }
});
