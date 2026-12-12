import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidAtlas, IAutoMovieSolidIntersection, IAutoMovieSolidSurface, IAutoMovieSolidTraceLaw } from "@automovie/interface";

import { solidTraceLawOf } from "./solidTraceLawOf";
import { solidTraceSolveSolveOn } from "./solidTraceSolveSolveOn";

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

describe("solidTraceSolveSolveOn", () => {
  test("solves the meeting on one host face by Newton from a nearby guess", () => {
    const t: number = 1.1;
    const p = solidTraceSolveSolveOn(cylinder, host, phase, t, [0.2, t - 0.1, 0.8, 1.6], 1e-12, 0, { left: 4 })!;
    onCircle(p, t);
    assert.equal(p.face, 0);
  });

  test("refuses a guess outside the part's chart", () => {
    const t: number = 1.1;
    assert.equal(solidTraceSolveSolveOn(cylinder, host, phase, t, [500, t, 0.8, 1.6], 1e-12, 0, { left: 4 }), null);
  });
});
