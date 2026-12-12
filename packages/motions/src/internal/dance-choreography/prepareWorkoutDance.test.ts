import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";

import type { AutoMovieMotionHumanWorkout } from "../../exercise/AutoMovieMotionHumanWorkout";
import { prepareWorkoutDance } from "./prepareWorkoutDance";

const dance = (
  body: IAutoMovieMotionHumanBody,
  params: AutoMovieMotionHumanWorkout.IDanceSteps | AutoMovieMotionHumanWorkout.IDancePlanted,
) =>
  requireMotionValue(prepareWorkoutDance(
    motionActionContext<AutoMovieMotionHumanWorkout.IDanceSteps | AutoMovieMotionHumanWorkout.IDancePlanted>(body, params),
  ));

describe("prepareWorkoutDance", () => {
  test("reports a refused stepping extent before placing feet", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const outcome: ReturnType<typeof prepareWorkoutDance> = prepareWorkoutDance(
      motionActionContext<AutoMovieMotionHumanWorkout.IDanceSteps>(body, {
        kind: "stepTouch", manner: { intensity: 0 },
      }),
    );
    assert.ok(!outcome.success);
    assert.equal(outcome.value, null);
    assert.equal(outcome.errors[0]?.axis, "manner.intensity");
    assert.equal(outcome.errors[0]?.value, 0);
  });

  test("adds one beat period per added count", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const bpm of [120, 90]) {
      const eight = dance(body, { kind: "stepTouch", bpm, count: 8 });
      const sixteen = dance(body, { kind: "stepTouch", bpm, count: 16 });
      assert.ok(nclose(sixteen.end - eight.end, (8 * 60) / bpm, 1e-6), `${bpm}: ${sixteen.end - eight.end}`);
    }
  });

  test("takes 120 bpm and eight counts when absent", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    assert.ok(nclose(dance(body, { kind: "stepTouch" }).end, dance(body, { kind: "stepTouch", bpm: 120, count: 8 }).end));
  });
});
