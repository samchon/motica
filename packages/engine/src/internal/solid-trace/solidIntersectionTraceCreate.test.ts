import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidIntersection, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidIntersectionTraceCreate } from "./solidIntersectionTraceCreate";

const R: number = 2;
/* A vertical cylinder of radius R: u is height, v the phase about +Z. */
const cylinder: IAutoMovieSolidSurface = {
  name: "cylinder",
  orientation: 1,
  domain: [-100, 100],
  period: 2 * Math.PI,
  jet: (u, v) => ({ success: true, value: {
    p: [R * Math.cos(v), R * Math.sin(v), u],
    u: [0, 0, 1],
    v: [-R * Math.sin(v), R * Math.cos(v), 0],
    uu: [0, 0, 0],
    uv: [0, 0, 0],
    vv: [-R * Math.cos(v), -R * Math.sin(v), 0],
  } }),
};
/* The plane z = 0, charted by x and y. */
const plane: IAutoMovieSolidSurface = {
  name: "plane",
  orientation: 1,
  domain: [-100, 100],
  jet: (u, v) => ({ success: true, value: { p: [u, v, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
};
const seed: IAutoMovieSolidIntersection.IInputSeed = { s: 0.05, phi: 0.3, y: R * Math.cos(0.3), theta: R * Math.sin(0.3) };
const input = (over: Partial<IAutoMovieSolidIntersection.IInput> = {}): IAutoMovieSolidIntersection.IInput => ({
  part: cylinder,
  host: plane,
  seed,
  parameter: { kind: "phase" },
  count: 12,
  tolerance: 1e-9,
  grazing: 0.01,
  ...over,
});

describe("solidIntersectionTraceCreate", () => {
  test("traces the circle at uniform phase from the seed", () => {
    const traced = solidIntersectionTraceCreate(input(), 64, 4, 6);
    assert(traced.curve !== null, traced.diagnostics[0]?.detail);
    assert.equal(traced.curve.points.length, 12);
    traced.curve.points.forEach((p: IAutoMovieSolidIntersection.IPoint, k: number): void => {
      assert(Math.abs(p.t - (seed.phi + (2 * Math.PI * k) / 12)) < 1e-9 || Math.abs(p.t - (2 * Math.PI * k) / 12) < 1e-9, `t ${p.t}`);
      assert(Math.abs(Math.hypot(p.point[0], p.point[1]) - R) < 1e-9);
      assert(Math.abs(p.point[2]) < 1e-9);
      // Square planes: asin near 1 turns a rounding d in the sine into sqrt(2 d) ~ 2e-8 rad.
      assert(Math.abs(p.angle - Math.PI / 2) < 1e-7);
    });
  });

  test("refuses an aperiodic part and too few points per turn", () => {
    const aperiodic = solidIntersectionTraceCreate(input({ part: { ...cylinder, period: undefined } }), 64, 4, 6);
    assert.equal(aperiodic.curve, null);
    assert.equal(aperiodic.diagnostics[0]!.contract, "periodic part");
    const sparse = solidIntersectionTraceCreate(input({ count: 7 }), 64, 4, 6);
    assert.equal(sparse.curve, null);
    assert.deepEqual(sparse.diagnostics, [{ producer: "solid.intersection.cylinder.plane", level: 6, contract: "trace count", detail: "7 points per turn, under 8" }]);
  });
});
