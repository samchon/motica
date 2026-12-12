import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidIntersection, IAutoMovieSolidSharedCurve, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidSharedCurveCreate } from "./solidSharedCurveCreate";

type Loop = ReturnType<IAutoMovieSolidSharedCurve.Loop>;

/* The unit circle in the host chart for t >= 0, and a point off the host chart otherwise. */
const outsideHost = (): Loop => ({ point: [3, 0], first: [0, 0], second: [0, 0] });
function circleWithinHost(t: number): Loop {
  if (t < 0) return outsideHost();
  const cos: number = Math.cos(t);
  const sin: number = Math.sin(t);
  return { point: [cos, sin], first: [-sin, cos], second: [-cos, -sin] };
}

/* The plane z = 0 charted by x and y, and the unit cylinder about z: they meet on the unit circle. */
const host: IAutoMovieSolidSurface = {
  name: "plane",
  orientation: 1,
  domain: [-2, 2],
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: { p: [u, v, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
};
const part: IAutoMovieSolidSurface = {
  name: "cylinder",
  orientation: -1,
  period: 2 * Math.PI,
  domain: [-2, 2],
  jet: (station: number, phase: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
    success: true,
    value: {
      p: [Math.cos(phase), Math.sin(phase), station],
      u: [0, 0, 1],
      v: [-Math.sin(phase), Math.cos(phase), 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [-Math.cos(phase), -Math.sin(phase), 0],
    },
  }),
};
const input: IAutoMovieSolidSharedCurve.IInput = {
  host,
  part,
  count: 8,
  tolerance: 1e-8,
  grazing: 0.05,
  keep: "outside",
  start: [0, 0],
  loop: circleWithinHost,
};

describe("solidSharedCurveCreate", () => {
  test("evaluates the analytic contact between the stored points by the owned clock", () => {
    const result: IAutoMovieSolidSharedCurve.IResult = solidSharedCurveCreate(input);
    assert(result.shared !== null, "the analytic surfaces share the circle");
    assert.deepEqual(result.diagnostics, []);
    const curve: IAutoMovieSolidIntersection.ICurve = result.shared.curve;
    assert.equal(curve.points.length, input.count);
    assert.equal(curve.at(0), curve.points[0]);
    const halfStep: number = Math.PI / 8;
    const sampled: IAutoMovieSolidIntersection.IPoint | null = curve.at(halfStep);
    assert(sampled !== null);
    assert(Math.abs(sampled.point[0] - Math.cos(halfStep)) <= 1e-12);
    assert(Math.abs(sampled.point[1] - Math.sin(halfStep)) <= 1e-12);
    assert(Math.abs(sampled.point[2]) <= 1e-12);
    assert.equal(curve.at(-halfStep), null);
  });

  test("keeps the scheduled point's own refusal when the loop leaves the host chart", () => {
    const rejectedClock: number = Math.PI / 4;
    const refused: IAutoMovieSolidSharedCurve.IResult = solidSharedCurveCreate({
      ...input,
      loop: (t: number): Loop => (t === rejectedClock ? outsideHost() : circleWithinHost(t)),
    });
    assert.equal(refused.shared, null);
    assert.equal(refused.diagnostics[0]?.contract, "shared loop");
    assert.equal(refused.diagnostics[0]?.detail, `at clock ${rejectedClock}: the loop leaves the host face's domain at [3, 0]`);
  });
});
