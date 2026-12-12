import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionWidths,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
} from "@automovie/interface";


import { createConstructionWidthsTurn } from "./createConstructionWidthsTurn";

describe("createConstructionWidthsTurn", () => {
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
  // Planes through the origin spanned by u and v.
  const plane = (u: AutoMovieVector3Tuple, v: AutoMovieVector3Tuple): IAutoMovieSolidSurface.IJet => ({
    p: [0, 0, 0], u, v, uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
  });
  const host: IAutoMovieSolidSurface = surface(plane([1, 0, 0], [0, 1, 0]), 1);
  const point: IAutoMovieSolidIntersection.IPoint = at([1, 0, 0], [0, 0, 0]);
  const turn = (part: IAutoMovieSolidSurface, diff: boolean): number =>
    requireGeometryValue(createConstructionWidthsTurn(traced(part, host, diff, point), point));

  test("reads the angle between the two outward normals", () => {
    assert.equal(turn(surface(plane([1, 0, 0], [0, 1, 0]), 1), false), 0);
    assert.equal(turn(surface(plane([1, 0, 0], [0, 0, 1]), 1), false), Math.PI / 2);
    assert.equal(turn(surface(plane([1, 0, 0], [0, 1, 0]), -1), false), Math.PI);
  });

  test("reads a diff's part normal turned inward", () => {
    assert.equal(turn(surface(plane([1, 0, 0], [0, 1, 0]), 1), true), Math.PI);
  });

  test("reads an oblique turn independently of the jets' lengths", () => {
    // The part plane holds the x axis and leans 60 degrees from the host plane.
    const value: number = turn(surface(plane([3, 0, 0], [0, 1, Math.sqrt(3)]), 1), false);
    assert.ok(Math.abs(value - Math.PI / 3) <= 4 * Number.EPSILON);
  });
});
