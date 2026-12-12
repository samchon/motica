import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidAtlas, IAutoMovieSolidIntersection, IAutoMovieSolidSurface, IAutoMovieSolidTraceLaw } from "@automovie/interface";

import { solidTraceLawOf } from "./solidTraceLawOf";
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

describe("solidTraceSolveSolve", () => {
  test("converges from a nearby guess to the circle where the cylinder meets the plane", () => {
    for (const t of [0, 0.7, 2.5, -1.2]) {
      const p = solidTraceSolveSolve(cylinder, host, phase, t, [0.1, t + 0.05, R * Math.cos(t) + 0.1, R * Math.sin(t) - 0.1], 0, 1e-12)!;
      onCircle(p, t);
      assert.equal(p.t, t);
    }
  });

  test("follows the host across a face boundary to the face that keeps the point", () => {
    // Two copies of the plane: face 0 keeps only x < 0 and hands the rest to face 1.
    const split: IAutoMovieSolidAtlas = {
      name: "halves",
      faces: [plane, plane],
      kept: (face, u) => ({ success: true, value: face === 0 ? u < 0 : u >= 0 }),
      across: (face, u, v) => ({ success: true, value: face === 0 ? { face: 1, u, v } : null }),
    };
    const p = solidTraceSolveSolve(cylinder, split, phase, 0.5, [0, 0.5, 1.7, 1], 0, 1e-12)!;
    assert.equal(p.face, 1);
    onCircle(p, 0.5);
  });

  test("refuses a point the host leaves at an open boundary", () => {
    const open: IAutoMovieSolidAtlas = { ...host, kept: () => ({ success: true, value: false }) };
    const observation = { meeting: null, trial: null } as never;
    assert.equal(solidTraceSolveSolve(cylinder, open, phase, 0.5, [0, 0.5, 1.7, 1], 0, 1e-12, observation), null);
    assert.equal((observation as { failure: { reason: string } }).failure.reason, "host-open-boundary");
  });
});
