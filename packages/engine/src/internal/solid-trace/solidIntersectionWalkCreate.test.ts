import { readGeometryRefusal } from "../test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidAtlas, IAutoMovieSolidIntersection, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidIntersectionWalkCreate } from "./solidIntersectionWalkCreate";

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
const seed: IAutoMovieSolidIntersection.IInputSeed = { s: 0.05, phi: 0.3, y: R * Math.cos(0.3), theta: R * Math.sin(0.3) };
const input = (part: IAutoMovieSolidSurface, at: IAutoMovieSolidIntersection.IInputSeed = seed): IAutoMovieSolidIntersection.IInput => ({
  part,
  host: plane,
  seed: at,
  parameter: { kind: "arc" },
  count: 16,
  tolerance: 1e-9,
  grazing: 0.01,
});

describe("solidIntersectionWalkCreate", () => {
  test("walks the circle once and fits an arc law through it from the corrected seed", () => {
    const walked = solidIntersectionWalkCreate(cylinder, host, input(cylinder), 16, 1e-9, 64, 4, 6);
    assert(walked.success, walked.success ? "" : readGeometryFailureReason(walked));
    const [s, phi, y, theta] = walked.value.x;
    assert(Math.abs(s) < 1e-9);
    assert(Math.abs(Math.hypot(y, theta) - R) < 1e-9);
    assert(Math.abs(phi - Math.atan2(theta, y)) < 1e-9);
    assert.equal(walked.value.face, 0);
    // The arc parameter runs with the phase, from the seed, at constant speed R.
    for (const t of [0, 1, 2.5, 4]) {
      const p: [number, number, number] = [R * Math.cos(phi + t), R * Math.sin(phi + t), 0];
      assert(Math.abs(walked.value.law.g(p, 0, t)) < 1e-2, `g at ${t}`);
    }
  });

  test("refuses a seed off the part's chart and a seed where the surfaces touch", () => {
    const outside = solidIntersectionWalkCreate(cylinder, host, input(cylinder, { ...seed, s: 500 }), 16, 1e-9, 64, 4, 6);
    assert.deepEqual(readGeometryRefusal(outside), "the seed has no owned regular surface chart");
    const parallel = solidIntersectionWalkCreate(plane, host, input(plane, { s: 0, phi: 0, y: 0, theta: 0 }), 16, 1e-9, 64, 4, 6);
    assert.deepEqual(readGeometryRefusal(parallel), "the surfaces touch at the seed");
  });
});
