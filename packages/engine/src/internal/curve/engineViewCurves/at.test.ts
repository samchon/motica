import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionFrame, IAutoMovieViewCurves, IAutoMovieViewPart } from "@automovie/interface";

import { at } from "./at";

const curve: IAutoMovieViewCurves.ICurve = {
  name: "front.positive",
  direction: "u",
  outline: {
    knots: [],
    domain: [0, 2],
    ends: {},
    parameter: undefined,
    spline: { xs: [0, 2], ys: [1, 3], curvatures: [0, 0] },
  },
};

function axis(frame: (station: number) => IAutoMovieLoftSectionFrame): IAutoMovieViewPart["axis"] {
  return { at: frame } as unknown as IAutoMovieViewPart["axis"];
}

describe("at", () => {
  test("offsets the frame origin by the scalar along the curve's direction", () => {
    const frame = {
      origin: [10, 0, 0],
      u: [0, 1, 0],
      v: [0, 0, 1],
    } as unknown as IAutoMovieLoftSectionFrame;
    const reading = at(curve, axis(() => frame), 1);
    assert.ok(reading.success);
    assert.equal(reading.value.scalar.value, 2);
    assert.deepEqual(reading.value.point, [10, 2, 0]);
  });

  test("refuses a curve without an outline", () => {
    assert.deepEqual(readGeometryRefusal(at({ ...curve, outline: null }, axis(() => { throw new Error(); }), 1)), "front.positive has no admitted source outline");
  });

  test("reports a failing axis as an explicit failure", () => {
    const reading = at(curve, axis(() => { throw new Error("no frame"); }), 1);
    assert.equal(reading.success, false);
    assert.ok(!reading.success && readGeometryFailureReason(reading).startsWith("front.positive at 1: the actual source axis failed: "));
  });
});
