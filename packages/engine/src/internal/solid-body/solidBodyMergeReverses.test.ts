import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { solidBodyMergeReverses } from "./solidBodyMergeReverses";

// A tube of radius r(u) about the station axis y; v is the phase.
function tube(radius: (u: number) => number, slope: (u: number) => number): IAutoMovieSolidSurface {
  return {
    name: "tube",
    orientation: 1,
    period: 2 * Math.PI,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: {
      p: [radius(u) * Math.cos(v), u, radius(u) * Math.sin(v)],
      u: [slope(u) * Math.cos(v), 1, slope(u) * Math.sin(v)],
      v: [-radius(u) * Math.sin(v), 0, radius(u) * Math.cos(v)],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [0, 0, 0],
    } }),
  };
}

describe("solidBodyMergeReverses", (): void => {
  test("a smooth tube keeps its normals coherent", (): void => {
    assert.equal(solidBodyMergeReverses(tube((): number => 1, (): number => 0), 2, 3, 8).value, false);
    assert.equal(solidBodyMergeReverses(tube((u: number): number => 1 + 0.25 * u, (): number => 0.25), 2, 3, 8).value, false);
  });

  test("a vanishing tangent is a reversal", (): void => {
    // The radius reaches zero at the end station, so the phase tangent vanishes.
    assert.equal(solidBodyMergeReverses(tube((u: number): number => 2 - u, (): number => -1), 2, 3, 8).value, true);
  });

  test("a radius crossing zero flips the normal between rows", (): void => {
    assert.equal(solidBodyMergeReverses(tube((u: number): number => 0.9 - u, (): number => -1), 2, 4, 8).value, true);
  });

  test("too few phase columns to separate opposite normals reads as reversed", (): void => {
    // Two phase samples per column pair: 0 and pi face opposite directions.
    assert.equal(solidBodyMergeReverses(tube((): number => 1, (): number => 0), 2, 3, 1).value, true);
  });
});
