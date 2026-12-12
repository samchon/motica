import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieSolidSurface } from "@automovie/interface";


import { sampleConstructionCurvesSampleRing } from "./sampleConstructionCurvesSampleRing";

describe("sampleConstructionCurvesSampleRing", () => {
  // A 1 m cylinder in kernel millimetres.
  const at = (u: number, v: number): AutoMovieVector3Tuple => [1000 * Math.cos(v), 1000 * Math.sin(v), u];
  const jet: IAutoMovieSolidSurface["jet"] = (u, v) => ({ success: true, value: {
    p: at(u, v),
    u: [0, 0, 1],
    v: [-1000 * Math.sin(v), 1000 * Math.cos(v), 0],
    uu: [0, 0, 0],
    uv: [0, 0, 0],
    vv: [-1000 * Math.cos(v), -1000 * Math.sin(v), 0],
  } });

  test("samples uniform phases with exact quarters, in metres", () => {
    const ring: Float64Array = new Float64Array(12);
    const sampled = sampleConstructionCurvesSampleRing({ name: "cylinder", orientation: 1, jet }, 500, ring);
    assert(sampled.success);
    const expected: number[] = [1, 0, 0.5, 0, 1, 0.5, -1, 0, 0.5, 0, -1, 0.5];
    ring.forEach((x: number, k: number): void => assert.ok(Math.abs(x - expected[k]!) < 1e-15, `${k}: ${x}`));
    // The second sample's phase is exactly pi / 2.
    assert.equal(ring[3], (1000 * Math.cos(Math.PI / 2)) / 1000);
  });

  test("reads through the surface's point reader when it has one", () => {
    const ring: Float64Array = new Float64Array(3);
    const sampled = sampleConstructionCurvesSampleRing(
      { name: "tip", orientation: 1, jet, point: (u) => ({ success: true, value: [0, 0, u] }) },
      2000,
      ring,
    );
    assert(sampled.success);
    assert.deepEqual([...ring], [0, 0, 2]);
  });
});
