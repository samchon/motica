import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieMotionHumanWalkParams,
} from "@automovie/interface";

import type { IWalkTempoClock } from "./IWalkTempoClock";
import type { IWalkTempoPlan } from "./IWalkTempoPlan";
import { walkClock } from "./walkClock";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IWalkStationPlan } from "./IWalkStationPlan";

type Context = IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanWalkParams, "pace">>;

/** Three heel strikes a second apart, left first, in a 3 s plan. */
const PLAN: IWalkTempoPlan = {
  end: 3,
  events: [
    { name: "leftHeelStrike0", time: 0.5 },
    { name: "rightHeelStrike1", time: 1.5 },
    { name: "leftHeelStrike2", time: 2.5 },
  ],
  contacts: [],
  posture: (seconds: number): IAutoMovieMotionHumanPosture => ({
    root: { x: seconds, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  }),
};

/** A walk with no station and no cadence; its draws are never read by a cadenced gait. */
const CONTEXT: Context = {
  params: {},
  offset: 0,
  random: () => {
    throw new Error("a cadenced or entrained walk draws no tempo");
  },
} as unknown as Context;

const CALLED = { called: true } as IAutoMovieMotionHumanWalkGait;

describe("walkClock", () => {
  test("keeps a cadenced gait's own plan when no beat entrains it", () => {
    assert.equal(requireMotionValue(walkClock(CONTEXT, PLAN, CALLED, null)), PLAN);
  });

  test("puts the plan on an entrained clock, whatever the gait", () => {
    // A clock that runs the film a second behind the plan.
    const late: IWalkTempoClock = {
      toFilm: (t: number): number => t + 1,
      toPlan: (t: number): number => t - 1,
    };
    const timed: IWalkStationPlan = requireMotionValue(walkClock(CONTEXT, PLAN, CALLED, late));
    assert.deepEqual(
      timed.events.map(({ time }) => time),
      [1.5, 2.5, 3.5],
    );
    assert.equal(timed.posture(2.5).root.x, 1.5);
  });
});
