import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieConstructionSplitSeam, IAutoMovieSolidSurface } from "@automovie/interface";


import { constructionSplitRealizeChordLoop } from "./constructionSplitRealizeChordLoop";

describe("constructionSplitRealizeChordLoop", () => {
  // The unit cylinder (cos v, sin v, u).
  const host: IAutoMovieSolidSurface = {
    name: "host",
    orientation: 1,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [Math.cos(v), Math.sin(v), u],
        u: [0, 0, 1],
        v: [-Math.sin(v), Math.cos(v), 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [-Math.cos(v), -Math.sin(v), 0],
      },
    }),
  };
  // The straight chord between the arc's ends, read from `from` to the other end.
  const seam = (from: 1 | -1): IAutoMovieConstructionSplitSeam.ISeam => ({
    ends: [
      [from, 0, 0],
      [-from, 0, 0],
    ],
    normal: [0, 0, 1],
    length: 2,
    at: (t: number): IAutoMovieConstructionSplitSeam.IPoint => ({
      point: [from * (1 - 2 * t), 0, 0],
      tangent: [-from, 0, 0],
      bend: [0, 0, 0],
    }),
  });
  const near = (actual: readonly number[], expected: readonly number[]): void =>
    actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]!) < 1e-12, `${i}: ${v} vs ${expected[i]}`));

  test("reads the host's arc over the first half turn", () => {
    const { at } = requireGeometryValue(constructionSplitRealizeChordLoop(host, 0, [0, Math.PI], seam(-1)));
    const point = requireGeometryValue(at(Math.PI / 2));
    near(point.p, [0, 1, 0]);
    near(point.d1, [-1, 0, 0]);
    near(point.d2, [0, -1, 0]);
  });

  test("reads the seam back from the arc's end over the second half turn", () => {
    for (const from of [-1, 1] as const) {
      const { at } = requireGeometryValue(constructionSplitRealizeChordLoop(host, 0, [0, Math.PI], seam(from)));
      const point = requireGeometryValue(at(1.25 * Math.PI));
      near(point.p, [-0.5, 0, 0]);
      near(point.d1, [2 / Math.PI, 0, 0]);
    }
  });

  test("places one fork at each end of the arc", () => {
    const { at, forks } = requireGeometryValue(constructionSplitRealizeChordLoop(host, 0, [0, Math.PI], seam(-1)));
    assert.deepEqual(
      forks.map((f) => [f.clock, f.rightAtKnot]),
      [
        [0, true],
        [Math.PI, false],
      ],
    );
    near(requireGeometryValue(at(forks[0]!.clock)).p, [1, 0, 0]);
    near(requireGeometryValue(at(forks[1]!.clock)).p, [-1, 0, 0]);
  });
});
