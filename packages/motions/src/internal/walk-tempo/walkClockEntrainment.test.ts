import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineRandom } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanWalkCadence,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieRandom,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { resolve as humanSkillResolve } from "../striking-timing/human-skill/resolve";
import type { IWalkTempoClock } from "./IWalkTempoClock";
import { walkClockEntrainment } from "./walkClockEntrainment";
import { requireMotionValue } from "../test/motions/requireMotionValue";

type Context = IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanWalkParams, "pace">>;

/**
 * The closed-form recurrence and two log-normal transformations stay below 16
 * s. Sixty-four binary64 rounding units at 16 s bound the comparison.
 */
const ROUNDING: number = 64 * Number.EPSILON * 16;

const CADENCE: IAutoMovieMotionHumanWalkCadence.ICadence = { cue: "pulse", foot: "left", index: 1 };

const BEATS: readonly IAutoMovieScheduleCue[] = [
  { name: "beat", time: 10 },
  { name: "beat", time: 10.5 },
  { name: "beat", time: 11 },
];

/** Four heel strikes half a second apart, right first. */
const PLANNED: Pick<IAutoMovieMotionHumanActionPlan, "end" | "events"> = {
  end: 2,
  events: [
    { name: "rightHeelStrike0", time: 0 },
    { name: "leftHeelStrike1", time: 0.5 },
    { name: "rightHeelStrike2", time: 1 },
    { name: "leftHeelStrike3", time: 1.5 },
  ],
};

/** An elite, fully disciplined walker 10.1 s into the film whose draws are the median. */
function context(cadence: IAutoMovieMotionHumanWalkCadence.ICadence | undefined): Context {
  const random: IAutoMovieRandom = AutoMovieEngineRandom.createRandom("0000000000000000");
  const centered: IAutoMovieRandom = {
    ...random,
    float: (index: number): number => (index === 0 ? 0.5 : 0.25),
  };
  return {
    params: cadence === undefined ? {} : { cadence },
    attributes: { discipline: 1 },
    offset: 10.1,
    skill: humanSkillResolve({ type: "level", level: "elite" }, "pace"),
    random: (): IAutoMovieRandom => centered,
    cue: () => ({ success: true, value: BEATS }),
  } as unknown as Context;
}

describe("walkClockEntrainment", () => {
  test("leaves a walk without a cadence unlocked", () => {
    assert.equal(requireMotionValue(walkClockEntrainment(context(undefined), PLANNED)), null);
  });

  test("lands each planned strike at its entrained film second, relative to the walk's start", () => {
    // The gain-0.7 recurrence toward beats 0 to 2 from a 0.1 s lag, less the
    // 10.1 s offset; d is the elite timer's median log-normal deviation.
    const variance: number = 0.01 ** 2 + 0.0125 ** 2;
    const d: number = 0.5 / Math.sqrt(1 + variance / 0.25) - 0.5;
    const clock: IWalkTempoClock | null = requireMotionValue(walkClockEntrainment(context(CADENCE), PLANNED));
    assert.ok(clock !== null);
    [0, 0.43 + d, 0.909 + 1.3 * d, 1.409 + 1.3 * d].forEach((film: number, k: number): void =>
      assert.ok(Math.abs(clock.toFilm(0.5 * k) - film) <= ROUNDING, `strike ${k}`),
    );
  });

  test("leaves a walk with a single strike unlocked", () => {
    const single = { ...PLANNED, events: PLANNED.events.slice(0, 1) };
    assert.equal(requireMotionValue(walkClockEntrainment(context(CADENCE), single)), null);
  });
});
