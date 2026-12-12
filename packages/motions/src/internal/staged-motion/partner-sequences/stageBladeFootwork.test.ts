import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanStageBladeFootwork,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { stageEntry } from "../../test/motions/stageEntry";
import { stageBladeFootwork } from "./stageBladeFootwork";

test("reports every invalid stage mark and cue before placing either foot", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanStageBladeFootwork.IParams = {
    style: "fencing", direction: "left", distance: -1, duration: 0, propCue: 2,
  };
  const plan: ReturnType<typeof stageBladeFootwork.plan> = stageBladeFootwork.plan(
    motionActionContext(body, params, { offset: 3, posture: stageEntry() }),
  );
  assert.equal(plan.success, false);
  assert.equal(plan.value, null);
  assert.deepEqual(
    plan.errors.map((error: IAutoMovieMotionError): readonly unknown[] =>
      [error.axis, error.value, error.location?.filmTime]),
    [["distance", -1, 3], ["duration", 0, 3], ["propCue", 2, 3]],
  );
});

test("accepts editing cues at both ends of the stage shift", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  for (const propCue of [0, 1]) {
    const params: IAutoMovieMotionHumanStageBladeFootwork.IParams = {
      style: "fencing", direction: "left", distance: 0.2, duration: 2, propCue,
    };
    const plan: ReturnType<typeof stageBladeFootwork.plan> = stageBladeFootwork.plan(
      motionActionContext(body, params, { posture: stageEntry() }),
    );
    assert.equal(plan.success, true);
    assert.equal(plan.value.end, 2);
    assert.equal(plan.value.events.find(
      (event: IAutoMovieMotionEvent): boolean => event.name === "propCue",
    )?.time, propCue * 2);
  }
});
