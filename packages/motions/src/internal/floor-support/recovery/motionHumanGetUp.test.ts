import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../../authoring/AutoMovieMotionHumanPose";
import { AutoMovieMotionHumanEvaluator } from "../../../perform/AutoMovieMotionHumanEvaluator";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import { LIE_DOWN_POSES } from "./LIE_DOWN_POSES";
import { motionHumanGetUp } from "./motionHumanGetUp";

describe("motionHumanGetUp", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  // A trained performer lying on the back.
  const lying: IAutoMovieMotionHumanPosture = {
    ...LIE_DOWN_POSES.supine,
    ...AutoMovieMotionHumanPose.lying({ yaw: 0, turn: 0 }),
    root: { x: 0, y: 0.12, z: 0 },
    limbs: {},
  };
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    body,
    {},
    { posture: lying, base: { kind: "lying" } },
  );
  const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "rising", length: 0.87, event: false },
      { name: "seated", length: 0.87 },
      { name: "squatting", length: 0.87 },
      { name: "standing", length: 0 },
    ],
  }));
  const route: IAutoMovieMotionHumanBase.IRiseStage<string>[] = [
    { stage: "sit", time: "seated" },
    { stage: "squat", time: "squatting" },
    { stage: "stood", time: "standing" },
  ];
  const rise = (on: IAutoMovieMotionHumanActionContext, stages: typeof route) =>
    motionHumanGetUp(on, { phases, start: "rising", route: stages });

  test("rises through sitting and a squat over the phases and ends standing", () => {
    const risen: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: prepareHumanPlan(requireMotionValue(rise(context, route))),
      parts: [],
    }));
    assert.ok(nclose(risen.end, phases.end, 1e-9));
    assert.equal(risen.ends?.kind, "standing");
    // The postures read forward and shuffled agree.
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, risen);
    const seconds: number[] = Array.from({ length: 8 }, (_, i) => (risen.end * i) / 7);
    const forward = seconds.map((s) => read(s, [], undefined, lying));
    const shuffled = new Array<IAutoMovieMotionHumanPosture>(seconds.length);
    for (let i: number = 0; i < seconds.length; ++i) {
      const j: number = (i * 3) % seconds.length;
      shuffled[j] = read(seconds[j]!, [], undefined, lying);
    }
    assert.deepEqual(shuffled, forward);
  });

  test("refuses a standing entry on its base and a route not ending stood", () => {
    const standing = rise(motionActionContext(body, {}), route);
    assert.ok(!standing.success && standing.value === null);
    assert.equal(standing.errors[0]?.axis, "base");
    const interrupted = rise(context, route.slice(0, 2));
    assert.ok(!interrupted.success && interrupted.value === null);
    const short = interrupted.errors[0];
    assert.deepEqual([short?.kind, short?.axis, short?.value], ["parameter", "route", "squat"]);
  });
});
