import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanAttribute } from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { draw } from "./draw";

describe("draw", () => {
  test("gives the mean itself with no spread", () => {
    assert.equal(requireMotionValue(draw("s", "band", "morale", { mean: 0.35, spread: 0 }))(3), 0.35);
  });

  test("repeats a member's draw and keeps it independent of other members and names", () => {
    const d: IAutoMovieMotionHumanAttribute.IDistribution = { mean: 0.5, spread: 0.2 };
    const sample: (index: number) => number = requireMotionValue(draw("s", "band", "morale", d));
    assert.equal(sample(2), requireMotionValue(draw("s", "band", "morale", d))(2));
    const values: number[] = [
      sample(2),
      sample(3),
      requireMotionValue(draw("s", "band", "fatigue", d))(2),
      requireMotionValue(draw("t", "band", "morale", d))(2),
    ];
    assert.equal(new Set(values).size, values.length);
  });

  test("clips to [0, 1] and keeps a uniform draw within sqrt(3) spreads of the mean", () => {
    const discipline: (index: number) => number = requireMotionValue(draw("s", "band", "discipline", { mean: 0.9, spread: 2 }));
    const fatigue: (index: number) => number = requireMotionValue(draw("s", "band", "fatigue", { mean: 0.5, spread: 0.1, shape: "uniform" }));
    for (let index: number = 0; index < 40; ++index) {
      const wide: number = discipline(index);
      assert.ok(0 <= wide && wide <= 1, `${wide}`);
      const uniform: number = fatigue(index);
      assert.ok(Math.abs(uniform - 0.5) <= Math.sqrt(3) * 0.1 + 1e-12, `${uniform}`);
    }
  });

  test("identifies an out-of-range mean or negative spread before any member draw", () => {
    for (const [mean, spread, axis] of [[1.1, 0, "mean"], [-0.1, 0, "mean"], [0.5, -0.01, "spread"]] as const) {
      const result: ReturnType<typeof draw> = draw("s", "band", "morale", { mean, spread });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]!.axis, `band.morale.${axis}`);
      assert.equal(result.errors[0]!.value, axis === "mean" ? mean : spread);
    }
  });
});
