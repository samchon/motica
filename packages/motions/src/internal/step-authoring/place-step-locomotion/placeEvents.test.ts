import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPosture, IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import type { IStepLocomotionStage } from "./IStepLocomotionStage";
import { place } from "./place";
import { placeEvents } from "./placeEvents";

const STILL: IAutoMovieMotionHumanPosture = {
  root: { x: 0, y: 0.9, z: 0 },
  yaw: 0,
  pitch: 0,
  roll: 0,
  joints: {},
  limbs: {},
};

function stage(
  start: number,
  end: number,
  events: readonly { name: string; time: number }[],
): IStepLocomotionStage {
  return {
    start,
    plan: {
      end: end - start,
      events: [...events],
      contacts: [],
      posture: () => STILL,
    },
  };
}

describe("place-step-locomotion/placeEvents", () => {
  test("a declined next stage cannot hold the finished step through the remaining clock", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const first: IStepLocomotionStage = stage(1, 3, [{ name: "arrive", time: 2 }]);
    const prefix: IAutoMovieMotionHumanPreparedPart = place(context.entry, [first], 3, 5, false);
    assert.deepEqual(prefix.events, []);
    assert.equal(prefix.tracks[0]!.end, 3);
    const complete: IAutoMovieMotionHumanPreparedPart = place(context.entry, [first], 3, 5, true);
    assert.deepEqual(complete.events, [{ name: "arrive", time: 3 }]);
    assert.equal(complete.tracks[0]!.end, 5);
  });
  test("renumbers footfalls continuously across stages, shifts times by start, and keeps non-footfalls only on last", () => {
    const first = stage(1, 3, [
      { name: "leftToeOff1", time: 0.2 },
      { name: "leftHeelStrike1", time: 0.8 },
      { name: "arrive", time: 2.0 },
    ]);
    const last = stage(3, 5, [
      { name: "leftToeOff1", time: 0.3 },
      { name: "rightHeelStrike1", time: 0.9 },
      { name: "arrive", time: 2.0 },
    ]);
    assert.deepEqual(placeEvents([first, last], last, true), [
      { name: "leftToeOff1", time: 1.2 },
      { name: "leftHeelStrike1", time: 1.8 },
      { name: "leftToeOff2", time: 3.3 },
      { name: "rightHeelStrike1", time: 3.9 },
      { name: "arrive", time: 5.0 },
    ]);
  });
});
