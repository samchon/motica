import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieConstructionSplitBand, IAutoMovieSolidSurface } from "@automovie/interface";

import { createConstructionSplitBand } from "./createConstructionSplitBand";
import { createConstructionSplitBandBuild } from "./createConstructionSplitBandBuild";

const cylinder = (name: string, r: number, cy: number, z0: number, dir: 1 | -1, orientation: 1 | -1): IAutoMovieSolidSurface => ({
  name,
  orientation,
  period: 2 * Math.PI,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
    success: true,
    value: {
      p: [r * Math.cos(v), cy + r * Math.sin(v), z0 + dir * u],
      u: [0, 0, dir],
      v: [-r * Math.sin(v), r * Math.cos(v), 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [-r * Math.cos(v), -r * Math.sin(v), 0],
    },
  }),
});
const input: IAutoMovieConstructionSplitBand.IInput = {
  name: "band",
  host: { surface: cylinder("host", 2, 0, 0, 1, -1), station: 0, into: -1 },
  arc: [0, Math.PI],
  normal: [0, 0, 1],
  child: { surface: cylinder("child", 0.8, 1, 0, -1, 1), station: 3, into: 1 },
  count: 16,
};
// A seam bowing toward +y from the arc's finish (-2, 0, 0) to its start (2, 0, 0), in the plane z = 0.
const seam: IAutoMovieConstructionSplitBand.IInputSeam = {
  curve: {
    ends: [[-2, 0, 0], [2, 0, 0]],
    normal: [0, 1, 0],
    at: (t: number) => ({
      point: [-2 + 4 * t, 0.5 * Math.sin(Math.PI * t), 0] as AutoMovieVector3Tuple,
      tangent: [4, 0.5 * Math.PI * Math.cos(Math.PI * t), 0] as AutoMovieVector3Tuple,
    }),
  } as unknown as IAutoMovieConstructionSplitBand.IInputSeam["curve"],
  corner: Math.PI / 8,
};

describe("createConstructionSplitBand", () => {
  test("builds a straight-chord band directly at its own count", () => {
    const out = createConstructionSplitBand(input);
    const direct = createConstructionSplitBandBuild(input);
    assert.ok(out.success && direct.success);
    if (!out.success || !direct.success) return;
    assert.deepEqual([out.value.hostPhases, out.value.loop, out.value.childPhases, out.value.length], [direct.value.hostPhases, direct.value.loop, direct.value.childPhases, direct.value.length]);
  });

  test("builds a curved-seam band finer and keeps every refined column of the mesh", () => {
    const out = createConstructionSplitBand({ ...input, seam });
    assert.ok(out.success, out.success ? "" : readGeometryFailureReason(out));
    if (!out.success) return;
    // Columns 22.5 degrees apart refine 16-fold; the kept columns are the mesh's own 16.
    assert.equal(out.value.loop.length, 16);
    assert.equal(out.value.childPhases.length, 16);
    out.value.hostPhases.forEach((phi: number, k: number): void => assert.ok(Math.abs(phi - (k * Math.PI) / 8) <= 1e-12, `${k}`));
    assert.equal(out.value.hostPhases.length, 9);
  });

  test("passes on a refusal", () => {
    assert.deepEqual(createConstructionSplitBand({ ...input, arc: [0, 2 * Math.PI] }), createConstructionSplitBandBuild({ ...input, arc: [0, 2 * Math.PI] }));
  });
});
