import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidAtlas, IAutoMovieSolidIntersection, IAutoMovieSolidSurface, IAutoMovieSolidTraceLaw } from "@automovie/interface";

import { solidTraceLawOf } from "./solidTraceLawOf";
import { solidTraceSolveAdvance } from "./solidTraceSolveAdvance";
import { solidTraceSolveSolve } from "./solidTraceSolveSolve";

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
const host: IAutoMovieSolidAtlas = {
  name: "plane",
  faces: [plane],
  kept: () => ({ success: true, value: true }),
  across: () => ({ success: true, value: null }),
};
const phase: IAutoMovieSolidTraceLaw.ILaw = solidTraceLawOf({ kind: "phase" })!;
/* Require a point on the circle of radius R in z = 0 at phase t. */
function onCircle(p: IAutoMovieSolidIntersection.IPoint, t: number, tolerance: number = 1e-9): void {
  assert(Math.abs(p.s) < tolerance, `s ${p.s}`);
  assert(Math.abs(p.phi - t) < tolerance, `phi ${p.phi}`);
  assert(Math.abs(p.y - R * Math.cos(t)) < tolerance, `y ${p.y}`);
  assert(Math.abs(p.theta - R * Math.sin(t)) < tolerance, `theta ${p.theta}`);
}

describe("solidTraceSolveAdvance", () => {
  test("walks the solved point along the circle to the target parameter", () => {
    const from = solidTraceSolveSolve(cylinder, host, phase, 0, [0, 0, R, 0], 0, 1e-12)!;
    for (const target of [0.3, 1.5, -2]) {
      const p = solidTraceSolveAdvance(cylinder, host, phase, from, target, 1e-12)!;
      assert.equal(p.t, target);
      onCircle(p, target, 1e-8);
    }
  });

  test("returns the point itself at its own parameter", () => {
    const from = solidTraceSolveSolve(cylinder, host, phase, 0, [0, 0, R, 0], 0, 1e-12)!;
    assert.equal(solidTraceSolveAdvance(cylinder, host, phase, from, 0, 1e-12), from);
  });
});
