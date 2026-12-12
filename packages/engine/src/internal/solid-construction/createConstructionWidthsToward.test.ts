import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionWidths,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
} from "@automovie/interface";


import { createConstructionWidthsToward } from "./createConstructionWidthsToward";

describe("createConstructionWidthsToward", () => {
  const surface = (jet: IAutoMovieSolidSurface.IJet, orientation: 1 | -1): IAutoMovieSolidSurface => ({
    name: "s",
    jet: () => ({ success: true, value: jet }),
    orientation,
  });
  const traced = (part: IAutoMovieSolidSurface, host: IAutoMovieSolidSurface, diff: boolean, point: IAutoMovieSolidIntersection.IPoint): IAutoMovieConstructionWidths.ITraced => ({
    curve: { part: "p", host: "h", parameter: { kind: "phase" }, points: [point], winding: 1, partWinding: 1, at: () => point },
    part,
    host: { name: "h", faces: [host], kept: () => ({ success: true, value: true }), across: () => ({ success: true, value: null }) },
    diff,
  });
  const at = (tangent: AutoMovieVector3Tuple, second: AutoMovieVector3Tuple): IAutoMovieSolidIntersection.IPoint => ({
    t: 0, phi: 0, s: 0, face: 0, y: 0, theta: 0,
    point: [0, 0, 0], tangent, second,
    rate: [0, 0, 0, 0], rate2: [0, 0, 0, 0], angle: 0,
  });
  // The circle (r cos t, r sin t, 0) at t = 0, where the plane z = 0 meets the cylinder of radius r about z.
  const r: number = 4;
  const host: IAutoMovieSolidSurface.IJet = { p: [r, 0, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] };
  const cylinder: IAutoMovieSolidSurface.IJet = { p: [r, 0, 0], u: [0, r, 0], v: [0, 0, 1], uu: [-r, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] };
  const circle: IAutoMovieSolidIntersection.IPoint = at([0, r, 0], [-r, 0, 0]);
  const read = (point: IAutoMovieSolidIntersection.IPoint, side: "part" | "host", orientation: 1 | -1, diff: boolean): number =>
    requireGeometryValue(createConstructionWidthsToward(traced(surface(cylinder, orientation), surface(host, 1), diff, point), point, side));

  test("reads the curve's curvature in the host, signed toward the part's outward normal", () => {
    // The curvature vector (-1/r, 0, 0) lies along the host's square direction; the part's outward normal is +x.
    assert.equal(read(circle, "host", 1, false), -1 / r);
    assert.equal(read(circle, "host", -1, false), 1 / r);
  });

  test("reads only the component square to the curve within the side", () => {
    // A circle is a normal section of the cylinder, so it does not turn within the part.
    assert.equal(read(circle, "part", 1, false), 0);
    // A second derivative leaving the plane by w turns within the part by w / r^2.
    const lifted: IAutoMovieSolidIntersection.IPoint = at([0, r, 0], [-r, 0, 8]);
    assert.equal(read(lifted, "part", 1, false), 8 / r ** 2);
    assert.equal(read(lifted, "part", 1, true), -8 / r ** 2);
  });

  test("ignores the curve's tangential acceleration", () => {
    assert.equal(read(at([0, r, 0], [-r, 5, 0]), "host", 1, false), -1 / r);
  });

  test("reads zero for a stationary point", () => {
    assert.equal(read(at([0, 0, 0], [-r, 0, 0]), "host", 1, false), 0);
  });
});
