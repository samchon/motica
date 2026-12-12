import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionWidths,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
} from "@automovie/interface";


import { createConstructionWidthsConcave } from "./createConstructionWidthsConcave";

describe("createConstructionWidthsConcave", () => {
  const R: number = 4;
  // The sphere R (cos v cos u, cos v sin u, sin v) at u = v = 0; its chart normal points outward.
  const sphere: IAutoMovieSolidSurface.IJet = {
    p: [R, 0, 0],
    u: [0, R, 0],
    v: [0, 0, R],
    uu: [-R, 0, 0],
    uv: [0, 0, 0],
    vv: [-R, 0, 0],
  };
  // The cylinder (R cos u, R sin u, v) at u = 0; its chart normal points outward.
  const cylinder: IAutoMovieSolidSurface.IJet = {
    p: [R, 0, 0],
    u: [0, R, 0],
    v: [0, 0, 1],
    uu: [-R, 0, 0],
    uv: [0, 0, 0],
    vv: [0, 0, 0],
  };
  const surface = (jet: IAutoMovieSolidSurface.IJet, orientation: 1 | -1): IAutoMovieSolidSurface => ({
    name: "s",
    jet: () => ({ success: true, value: jet }),
    orientation,
  });
  const zero: AutoMovieVector3Tuple = [0, 0, 0];
  const point: IAutoMovieSolidIntersection.IPoint = {
    t: 0, phi: 0, s: 0, face: 0, y: 0, theta: 0,
    point: [R, 0, 0], tangent: [0, 1, 0], second: zero,
    rate: [0, 0, 0, 0], rate2: [0, 0, 0, 0], angle: 0,
  };
  const traced = (part: IAutoMovieSolidSurface, host: IAutoMovieSolidSurface, diff: boolean): IAutoMovieConstructionWidths.ITraced => ({
    curve: { part: "p", host: "h", parameter: { kind: "phase" }, points: [point], winding: 1, partWinding: 1, at: () => point },
    part,
    host: { name: "h", faces: [host], kept: () => ({ success: true, value: true }), across: () => ({ success: true, value: null }) },
    diff,
  });

  test("reads a convex sphere's curvature as negative toward its outward normal", () => {
    assert.equal(requireGeometryValue(createConstructionWidthsConcave(traced(surface(cylinder, 1), surface(sphere, 1), false), point, "host")), -1 / R);
  });

  test("reads a sphere seen from inside as concave", () => {
    assert.equal(requireGeometryValue(createConstructionWidthsConcave(traced(surface(cylinder, 1), surface(sphere, -1), false), point, "host")), 1 / R);
  });

  test("takes the greater principal curvature", () => {
    // Toward the outward normal the cylinder's curvatures are -1/R and 0; toward the inward one, 1/R and 0.
    assert.equal(requireGeometryValue(createConstructionWidthsConcave(traced(surface(sphere, 1), surface(cylinder, 1), false), point, "host")), 0);
    assert.equal(requireGeometryValue(createConstructionWidthsConcave(traced(surface(sphere, 1), surface(cylinder, -1), false), point, "host")), 1 / R);
  });

  test("turns the part's normal inward for a diff", () => {
    assert.equal(requireGeometryValue(createConstructionWidthsConcave(traced(surface(sphere, 1), surface(cylinder, 1), false), point, "part")), -1 / R);
    assert.equal(requireGeometryValue(createConstructionWidthsConcave(traced(surface(sphere, 1), surface(cylinder, 1), true), point, "part")), 1 / R);
  });

  test("reads zero where the chart degenerates", () => {
    const flat: IAutoMovieSolidSurface.IJet = { ...sphere, v: [0, R, 0] };
    assert.equal(requireGeometryValue(createConstructionWidthsConcave(traced(surface(flat, 1), surface(sphere, 1), false), point, "part")), 0);
  });
});
