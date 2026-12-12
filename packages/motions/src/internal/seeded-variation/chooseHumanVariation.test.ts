import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanVariation } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { chooseHumanVariation } from "./chooseHumanVariation";

const choice = (weights: readonly number[]): IAutoMovieMotionHumanVariation.IChoice => ({
  key: "stance",
  options: weights.map((weight: number, value: number) => ({ value, weight })),
  source: { type: "provisional", missing: "a unit case" },
});

describe("chooseHumanVariation", async () => {
  const body = await humanFixtureBody("m-average");
  const context = (seed: string): IAutoMovieMotionHumanActionContext => motionActionContext(body, {}, { seed });

  test("picks the option whose running weight first passes the seeded draw scaled to the total", () => {
    for (const seed of ["a", "b", "c", "d", "e"]) {
      const c: IAutoMovieMotionHumanActionContext = context(seed);
      const u: number = c.random("variation/stance/choice").float(0) * 6;
      const expected: number = u < 1 ? 0 : u < 3 ? 1 : 2;
      assert.equal(requireMotionValue(chooseHumanVariation(c, choice([1, 2, 3]))).value, expected);
    }
  });

  test("replays its pick for the same seed and key, and reports the use", () => {
    const first = requireMotionValue(chooseHumanVariation(context("same"), choice([1, 1, 1])));
    const again = requireMotionValue(chooseHumanVariation(context("same"), choice([1, 1, 1])));
    assert.deepEqual(first, again);
    assert.equal(first.use.key, "stance");
    assert.equal(first.use.value, first.value);
  });

  test("always picks a lone option, and refuses no options or a non-positive weight", () => {
    assert.equal(requireMotionValue(chooseHumanVariation(context("x"), choice([0.5]))).value, 0);
    for (const weights of [[], [1, 0], [1, -1]])
      assert.equal(readMotionFinding(chooseHumanVariation(context("x"), choice(weights))).path, "options");
  });
});
