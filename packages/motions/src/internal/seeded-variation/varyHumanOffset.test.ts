import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { varyHumanOffset } from "./varyHumanOffset";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("varyHumanOffset", async () => {
  const body = await humanFixtureBody("m-average");
  const context = (seed: string): IAutoMovieMotionHumanActionContext => motionActionContext(body, {}, { seed });

  test("keeps every offset within its bound: normals truncated at 2 spreads, the deviation shrunk to fit", () => {
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"])
      for (const dimensions of [1, 2, 3] as const) {
        const { offset, use } = requireMotionValue(varyHumanOffset(context(seed), { key: "aim", deviation: 0.05, bound: 0.04, dimensions }));
        assert.equal(offset.length, dimensions);
        assert.ok(Math.hypot(...offset) <= 0.04 + 1e-15);
        assert.equal(use.value, Math.hypot(...offset));
      }
  });

  test("scales its draw with the deviation where the bound does not bind", () => {
    const small = requireMotionValue(varyHumanOffset(context("s"), { key: "aim", deviation: 0.01, bound: 1, dimensions: 2 }));
    const large = requireMotionValue(varyHumanOffset(context("s"), { key: "aim", deviation: 0.03, bound: 1, dimensions: 2 }));
    small.offset.forEach((x: number, i: number): void => assert.ok(Math.abs(large.offset[i]! - 3 * x) < 1e-15));
  });

  test("gives zero offsets for a zero deviation, and refuses a negative deviation or bound", () => {
    assert.deepEqual(requireMotionValue(varyHumanOffset(context("z"), { key: "aim", deviation: 0, bound: 1, dimensions: 3 })).offset, [0, 0, 0]);
    assert.equal(readMotionFinding(varyHumanOffset(context("z"), { key: "aim", deviation: -0.1, bound: 1, dimensions: 1 })).path, "deviation");
    assert.equal(readMotionFinding(varyHumanOffset(context("z"), { key: "aim", deviation: 0.1, bound: -1, dimensions: 1 })).path, "bound");
  });
});
