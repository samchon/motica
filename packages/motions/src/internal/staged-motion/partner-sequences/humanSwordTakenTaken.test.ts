import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSwordParry,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { preparedMotion } from "../../test/motions/preparedMotion";
import { stageEntry } from "../../test/motions/stageEntry";
import { humanSwordTakenTaken } from "./humanSwordTakenTaken";

test("keeps the partner's warning when the placed action has no prop", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "parameter", axis: "duration", value: 1,
    reason: "The partner used a default duration.",
    fix: "Supply the duration in seconds.",
  }, 2, undefined, "warning");
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwordParry.ITaken> = {
    ...motionActionContext(body, { against: "partner" }, { offset: 3, posture: stageEntry() }),
    action: (): ReturnType<IAutoMovieMotionHumanActionContext["action"]> => ({
      success: true,
      value: {
        subject: "b", name: "stand", family: "stand", params: {},
        motion: preparedMotion.of([]), offset: 2, entryTime: 2, end: 3,
      },
      warnings: [warning],
    }),
  };
  const result: ReturnType<typeof humanSwordTakenTaken.plan> = humanSwordTakenTaken.plan(context);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.warnings, [warning]);
  assert.equal(result.errors[0]?.axis, "against");
  assert.equal(result.errors[0]?.location?.filmTime, 3);
});
