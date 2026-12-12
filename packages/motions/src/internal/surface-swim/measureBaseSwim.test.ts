import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBase, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanSwim } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { measureBaseSwim } from "./measureBaseSwim";

/** The swum cycles and seconds, failing the case on a refusal. */
function swum(measure: IAutoMovieMotionHumanBase.ISwimMeasure): { cycles: number; duration: number } {
  if (!measure.success)
    assert.fail(measure.errors.map(({ axis, reason }) => `${axis}: ${reason}`).join(", "));
  return measure.value;
}

const REPEATED: readonly IAutoMovieMotionHumanSwim.Kind[] = [
  "treadWater",
  "frontCrawl",
  "dogPaddle",
  "breaststroke",
  "backstroke",
  "float",
];

describe("measureBaseSwim", () => {
  test("lasts a whole number of equal cycles, three when unstated", async () => {
    const context = motionActionContext(await humanFixtureBody("m-average"), {});
    for (const stroke of REPEATED) {
      const one = swum(measureBaseSwim(context, { stroke, water: 1, cycles: 1 }));
      const four = swum(measureBaseSwim(context, { stroke, water: 1, cycles: 4 }));
      const unstated = swum(measureBaseSwim(context, { stroke, water: 1 }));
      assert.ok(one.duration > 0, stroke);
      assert.ok(nclose(four.duration, 4 * one.duration, 1e-12), stroke);
      assert.equal(unstated.cycles, 3);
      assert.ok(nclose(unstated.duration, 3 * one.duration, 1e-12), stroke);
    }
    assert.equal(swum(measureBaseSwim(context, { stroke: "falter", water: 1 })).cycles, 1);
  });

  test("stretches every cycle by the action's time scale", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const natural = motionActionContext(body, {});
    const slow = motionActionContext(body, {}, { tempo: 1.5 });
    for (const stroke of [...REPEATED, "falter"] as const) {
      const request = { stroke, water: 0, cycles: 1 };
      assert.ok(
        nclose(swum(measureBaseSwim(slow, request)).duration, 1.5 * swum(measureBaseSwim(natural, request)).duration, 1e-12),
        stroke,
      );
    }
  });

  test("returns a refusal as a failed measure instead of throwing it", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const cases: readonly [ReturnType<typeof motionActionContext>, IAutoMovieMotionHumanBase.IMeasureSwim, string][] = [
      [motionActionContext(body, {}), { stroke: "frontCrawl" }, "water"],
      [motionActionContext(body, {}), { stroke: "falter", water: 0, cycles: 2 }, "cycles"],
      [motionActionContext(body, {}), { stroke: "backstroke", water: 0, cycles: 0.5 }, "cycles"],
      // The butterfly holds its one measured cadence.
      [motionActionContext(body, {}, { tempo: 1.5 }), { stroke: "butterfly", water: 0, cycles: 1 }, "tempo"],
    ];
    for (const [context, request, axis] of cases) {
      const measure = measureBaseSwim(context, request);
      assert.equal(measure.success, false, axis);
      if (!measure.success) assert.equal(measure.errors[0]?.axis, axis);
    }
  });
});
