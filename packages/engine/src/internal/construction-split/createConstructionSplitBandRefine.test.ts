import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieConstructionSplitBand, IAutoMovieConstructionSplitSeam, IAutoMovieSolidSurface } from "@automovie/interface";

import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { createConstructionSplitBandRefine } from "./createConstructionSplitBandRefine";

const circle = (r: number): IAutoMovieSolidSurface =>
  ({
    name: "host",
    orientation: -1,
    jet: (u: number, v: number) => ({
      success: true,
      value: {
        p: [r * Math.cos(v), r * Math.sin(v), u],
        u: [0, 0, 1],
        v: [-r * Math.sin(v), r * Math.cos(v), 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [-r * Math.cos(v), -r * Math.sin(v), 0],
      },
    }),
  });
// The straight seam from the arc's finish back to its start.
const chord = (from: AutoMovieVector3Tuple, to: AutoMovieVector3Tuple): IAutoMovieConstructionSplitBand.IInputSeam => {
  const difference: AutoMovieVector3Tuple = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const length: number = Math.hypot(...difference);
  return {
    curve: {
      ends: [from, to],
      length,
      normal: [0, 0, 1],
      at: (t: number): IAutoMovieConstructionSplitSeam.IPoint => ({
        point: [from[0] + difference[0] * t, from[1] + difference[1] * t, from[2] + difference[2] * t],
        tangent: [difference[0] / length, difference[1] / length, difference[2] / length],
        bend: [0, 0, 0],
      }),
    },
    corner: 0.1,
  };
};
const input = (arc: [number, number], count: number, seam?: IAutoMovieConstructionSplitBand.IInputSeam): IAutoMovieConstructionSplitBand.IInput =>
  ({
    name: "band",
    host: { surface: circle(2), station: 0, into: -1 },
    child: { surface: circle(1), station: 1, into: 1 },
    normal: [0, 0, 1],
    arc,
    count,
    ...(seam === undefined ? {} : { seam }),
  });
const end = (phi: number): AutoMovieVector3Tuple => [2 * Math.cos(phi), 2 * Math.sin(phi), 0];

describe("createConstructionSplitBandRefine", () => {
  test("keeps one strip column per mesh column on a straight chord", () => {
    assert.equal(requireGeometryValue(createConstructionSplitBandRefine(input([0, Math.PI], 16))), 1);
  });

  test("refines a curved seam by its largest chord turn in degrees, rounded up", () => {
    // Arc columns 0.025 rad apart turn 1.43 degrees; the straight seam turns none.
    assert.equal(requireGeometryValue(createConstructionSplitBandRefine(input([0, 0.1], 8, chord(end(0.1), end(0))))), 2);
    // A seam read from its far end gives the same turn.
    assert.equal(requireGeometryValue(createConstructionSplitBandRefine(input([0, 0.1], 8, chord(end(0), end(0.1))))), 2);
  });

  test("caps the refinement at 16", () => {
    // Columns 22.5 degrees apart.
    assert.equal(requireGeometryValue(createConstructionSplitBandRefine(input([0, Math.PI], 16, chord(end(Math.PI), end(0))))), 16);
  });
});
