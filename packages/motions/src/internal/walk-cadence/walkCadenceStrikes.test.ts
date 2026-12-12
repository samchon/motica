import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineRandom } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanWalkCadence,
  IAutoMovieRandom,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { resolve as humanSkillResolve } from "../striking-timing/human-skill/resolve";
import type { IWalkCadenceContext } from "./IWalkCadenceContext";
import { walkCadenceStrikes } from "./walkCadenceStrikes";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/**
 * The closed-form recurrence and two log-normal transformations stay below 16
 * s. Sixty-four binary64 rounding units at 16 s bound the comparison.
 */
const ROUNDING: number = 64 * Number.EPSILON * 16;

/** A stream whose lock draw is 0.5 and whose normal draws are the median. */
function centered(): IAutoMovieRandom {
  const random: IAutoMovieRandom = AutoMovieEngineRandom.createRandom("0000000000000000");
  return { ...random, float: (index: number): number => (index === 0 ? 0.5 : 0.25) };
}

function context(cues: readonly IAutoMovieScheduleCue[]): IWalkCadenceContext {
  const random: IAutoMovieRandom = centered();
  return {
    attributes: { discipline: 1 },
    offset: 10.1,
    skill: humanSkillResolve({ type: "level", level: "elite" }, "pace"),
    random: (): IAutoMovieRandom => random,
    cue: () => ({ success: true, value: cues }),
  };
}

const STRIKES: IAutoMovieMotionHumanWalkCadence.IStrikesStrikes = [
  { side: "right", time: 0 },
  { side: "left", time: 0.5 },
  { side: "right", time: 1 },
  { side: "left", time: 1.5 },
];

const CADENCE: IAutoMovieMotionHumanWalkCadence.ICadence = {
  cue: "pulse",
  foot: "left",
  index: 1,
};

describe("walkCadenceStrikes", () => {
  test("corrects the asynchrony by the gain-0.7 recurrence and keeps the plan after the last beat", () => {
    // The first left foot names beat 1, so the leading right foot names beat 0;
    // the accent cue is not a beat. The phase errors after the first are
    // 0.3 A + d and 0.09 A + 1.3 d, d the median timer deviation of the elite
    // skill's log-normal draw (CV 0.025 x 0.5 s and motor 0.01 s).
    const actual: number[] | null = requireMotionValue(walkCadenceStrikes(
      context([
        { name: "beat", time: 10 },
        { name: "accent", time: 10.25 },
        { name: "beat", time: 10.5 },
        { name: "beat", time: 11 },
      ]),
      CADENCE,
      STRIKES,
    ));
    const variance: number = 0.01 ** 2 + 0.0125 ** 2;
    const deviation: number = 0.5 / Math.sqrt(1 + variance / 0.25) - 0.5;
    const expected: readonly number[] = [
      10.1,
      10.53 + deviation,
      11.009 + 1.3 * deviation,
      11.509 + 1.3 * deviation,
    ];
    assert.ok(actual !== null);
    assert.equal(actual.length, expected.length);
    actual.forEach((time: number, k: number): void =>
      assert.ok(Math.abs(time - expected[k]!) <= ROUNDING, `strike ${k}: ${time}`),
    );
  });

  test("refuses a beat every second, beyond the gait's allowed stretch of its half-second step", () => {
    const refused = walkCadenceStrikes(
          context([
            { name: "beat", time: 10 },
            { name: "beat", time: 11 },
            { name: "beat", time: 12 },
          ]),
          CADENCE,
          STRIKES,
    );
    assert.equal(refused.value, null);
    assert.equal(readMotionFinding(refused).path, "cadence");
  });

  test("leaves a walk with a single strike unlocked", () => {
    assert.equal(
      requireMotionValue(walkCadenceStrikes(context([{ name: "beat", time: 10 }]), CADENCE, STRIKES.slice(0, 1))),
      null,
    );
  });
});
