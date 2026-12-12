import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidChainSurface } from "./solidChainSurface";

/*
 * A straight spline tube along +y between two stations. Its section is the
 * periodic B-spline on a regular 16-gon of unit control points, in the
 * `[x_0..x_15, z_0..z_15]` layout; the stations ride the frame origin alone.
 */
function tube(lo: number, hi: number): IAutoMovieLoftChain {
  const count: number = 16;
  const phases: number[] = Array.from({ length: count }, (_: unknown, i: number): number => (2 * Math.PI * i) / count);
  const coefficients: number[] = [...phases.map(Math.cos), ...phases.map(Math.sin)];
  return {
    name: "endpoint-tube",
    basis: "spline",
    order: count,
    rule: "polar",
    samples: count,
    orientation: 1,
    layers: [lo, hi].map(
      (station: number): IAutoMovieLoftChain.ILayer => ({
        y: station,
        coefficients,
        slopes: new Array<number>(coefficients.length).fill(0),
        curvatures: new Array<number>(coefficients.length).fill(0),
        frame: { origin: [0, station, 0], u: [1, 0, 0], v: [0, 0, 1] },
        frameSlopes: { origin: [0, 1, 0], u: [0, 0, 0], v: [0, 0, 0] },
        frameCurvatures: { origin: [0, 0, 0], u: [0, 0, 0], v: [0, 0, 0] },
      }),
    ),
  };
}

describe("solidChainSurface", () => {
  test("keeps exact declared ends and refuses exterior points and jets", () => {
    for (const [lo, hi] of [
      [0, 3 / 7],
      [-3 / 7, 0],
      [0, 1],
    ] satisfies [number, number][]) {
      const surface = requireGeometryValue(solidChainSurface(tube(lo, hi)));
      assert(surface.point !== undefined);
      assert.deepEqual(surface.domain, [lo, hi]);
      assert.equal(requireGeometryValue(surface.point(lo, 0))[1], lo);
      assert.equal(requireGeometryValue(surface.point(hi, 0))[1], hi);
      for (const share of [0.25, 0.5, 0.75]) {
        const station: number = lo + (hi - lo) * share;
        assert(Math.abs(requireGeometryValue(surface.point(station, 0))[1] - station) < 1e-12);
      }
      for (const outside of [lo - Number.EPSILON, hi + Number.EPSILON]) {
        assert.match(readMissingGeometryRefusal(surface.point(outside, 0)), /owned original domain/);
        assert.match(readMissingGeometryRefusal(surface.jet(outside, 0)), /owned original domain/);
      }
    }
  });
});
