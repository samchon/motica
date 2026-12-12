import { readGeometryRefusal } from "../test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieConstructionSplitBand, IAutoMovieSolidSurface } from "@automovie/interface";

import { createConstructionSplitBandBuild } from "./createConstructionSplitBandBuild";

// A cylinder of radius r about the vertical line through (0, cy), its stations running along z from z0 in direction dir.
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
// The host tube of radius 2 ends at z = 0; a radius-0.8 child tube below is centred at (0, 1) inside the upper semicircle and starts at z = -3.
const input: IAutoMovieConstructionSplitBand.IInput = {
  name: "band",
  host: { surface: cylinder("host", 2, 0, 0, 1, -1), station: 0, into: -1 },
  arc: [0, Math.PI],
  normal: [0, 0, 1],
  child: { surface: cylinder("child", 0.8, 1, 0, -1, 1), station: 3, into: 1 },
  count: 16,
};
const near = (a: readonly number[], b: readonly number[]): boolean => a.every((x: number, i: number): boolean => Math.abs(x - b[i]!) <= 1e-12);

describe("createConstructionSplitBandBuild", () => {
  test("loops over the host's half ring and back along the chord", () => {
    const out = createConstructionSplitBandBuild(input);
    assert.ok(out.success, out.success ? "" : readGeometryFailureReason(out));
    if (!out.success) return;
    const band: IAutoMovieConstructionSplitBand.IBand = out.value;
    assert.equal(band.loop.length, 16);
    band.hostPhases.forEach((phi: number, k: number): void => assert.ok(Math.abs(phi - (k * Math.PI) / 8) <= 1e-15, `${k}`));
    for (let k: number = 0; k <= 8; ++k) assert.ok(near(band.loop[k]!, [2 * Math.cos((k * Math.PI) / 8), 2 * Math.sin((k * Math.PI) / 8), 0]), `${k}`);
    // Past the arc the loop runs straight from (-2, 0, 0) back toward (2, 0, 0).
    for (let k: number = 9; k < 16; ++k) assert.ok(near(band.loop[k]!, [-2 + (4 * (k - 8)) / 8, 0, 0]), `${k}`);
    assert.equal(band.childPhases.length, 16);
    assert.ok(band.length > 0);
  });

  test("refuses a zero-span arc whose chord has no direction", () => {
    assert.deepEqual(readGeometryRefusal(createConstructionSplitBandBuild({ ...input, arc: [0, 0] })), "the chord gives no direction square to it in the end plane toward the arc");
  });

  test("refuses a seam plane holding the direction toward the arc", () => {
    const seam: IAutoMovieConstructionSplitBand.IInputSeam = {
      curve: {
        ends: [[-2, 0, 0], [2, 0, 0]],
        normal: [0, 0, 1],
        at: (t: number) => ({ point: [-2 + 4 * t, 0, 0] as AutoMovieVector3Tuple, tangent: [1, 0, 0] as AutoMovieVector3Tuple }),
      } as unknown as IAutoMovieConstructionSplitBand.IInputSeam["curve"],
      corner: Math.PI / 8,
    };
    assert.deepEqual(readGeometryRefusal(createConstructionSplitBandBuild({ ...input, seam })), "the seam plane holds the direction toward the band's arc");
  });

  test("refuses a host whose tangent plane degenerates at the arc start", () => {
    const host: IAutoMovieSolidSurface = cylinder("host", 2, 0, 0, 1, -1);
    const flat: IAutoMovieSolidSurface = { ...host, jet: (u: number, v: number) => ({ ...host.jet(u, v), u: [0, 0, 0] }) };
    assert.deepEqual(readGeometryRefusal(createConstructionSplitBandBuild({ ...input, host: { ...input.host, surface: flat } })), "the host's tangent plane at the arc's start is degenerate");
  });
});
