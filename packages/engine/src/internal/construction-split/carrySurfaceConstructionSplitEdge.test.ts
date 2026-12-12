import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieConstructionBandEdge, IAutoMovieSolidSurface } from "@automovie/interface";

import { carrySurfaceConstructionSplitEdge } from "./carrySurfaceConstructionSplitEdge";

// The flat strip p = (u, c, 0) over u in [0, 2].
const strip: IAutoMovieSolidSurface = {
  name: "strip",
  orientation: 1,
  period: 7,
  domain: [0, 2],
  jet: (u: number, c: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: { p: [u, c, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
};
// The owner's far edge rises to z = 1 + c; its near edge sinks to z = -c.
const edge: IAutoMovieConstructionBandEdge.Loop = (c: number) => ({
  success: true,
  value: { p: [2, c, 1 + c], d1: [0, 1, 1], d2: [0, 0, 0] },
});
const start: IAutoMovieConstructionBandEdge.Loop = (c: number) => ({
  success: true,
  value: { p: [0, c, -c], d1: [0, 1, -1], d2: [0, 0, 0] },
});
const near = (a: readonly number[], b: readonly number[]): void => a.forEach((x: number, i: number): void => assert.ok(Math.abs(x - b[i]!) <= 1e-12, `${i}: ${x} vs ${b[i]}`));

describe("carrySurfaceConstructionSplitEdge", () => {
  test("keeps the strip's identity", () => {
    const carried: IAutoMovieSolidSurface = carrySurfaceConstructionSplitEdge(strip, 2, edge);
    assert.deepEqual([carried.name, carried.orientation, carried.period, carried.domain], ["strip", 1, 7, [0, 2]]);
  });

  test("leaves the near edge and moves the far edge onto its owner's curve with its cross derivatives", () => {
    const carried: IAutoMovieSolidSurface = carrySurfaceConstructionSplitEdge(strip, 2, edge);
    assert.deepEqual(carried.jet(0, 0.5), strip.jet(0, 0.5));
    const far: IAutoMovieSolidSurface.IJet = requireGeometryValue(carried.jet(2, 0.5));
    near(far.p, [2, 0.5, 1.5]);
    near(far.v, [0, 1, 1]);
    near(far.vv, [0, 0, 0]);
    // The quintic weight is flat at both ends.
    near(far.u, [1, 0, 0]);
  });

  test("blends by the quintic smoothstep weight between the edges", () => {
    // At s = 1/2: V = 1/2, V' = 30/16 / 2 and V'' = 0.
    const mid: IAutoMovieSolidSurface.IJet = requireGeometryValue(carrySurfaceConstructionSplitEdge(strip, 2, edge).jet(1, 0.5));
    near(mid.p, [1, 0.5, 0.75]);
    near(mid.u, [1, 0, 0.9375 * 1.5]);
    near(mid.v, [0, 1, 0.5]);
    near(mid.uu, [0, 0, 0]);
    near(mid.uv, [0, 0, 0.9375]);
  });

  test("moves the near edge onto a given start curve", () => {
    const carried: IAutoMovieSolidSurface = carrySurfaceConstructionSplitEdge(strip, 2, edge, start);
    const startJet: IAutoMovieSolidSurface.IJet = requireGeometryValue(carried.jet(0, 0.5));
    near(startJet.p, [0, 0.5, -0.5]);
    near(startJet.v, [0, 1, -1]);
    near(requireGeometryValue(carried.jet(2, 0.5)).p, [2, 0.5, 1.5]);
    // Halfway each edge carries half its displacement: (1.5 - 0.5) / 2.
    near(requireGeometryValue(carried.jet(1, 0.5)).p, [1, 0.5, 0.5]);
  });
});
