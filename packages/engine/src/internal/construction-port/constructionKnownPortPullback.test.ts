import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector2Tuple, AutoMovieVector3Tuple, IAutoMovieConstructionKnownPortSide, IAutoMovieSolidSurface } from "@automovie/interface";


import { constructionKnownPortPullback } from "./constructionKnownPortPullback";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";

describe("constructionKnownPortPullback", () => {
  // F(x, y) = (x, y, x² + x y + y²) and the map m(u, v) = (u + v², u v).
  const F = (x: number, y: number): AutoMovieVector3Tuple => [x, y, x * x + x * y + y * y];
  const m = (u: number, v: number): AutoMovieVector2Tuple => [u + v * v, u * v];
  const field: IAutoMovieSolidSurface = {
    name: "field",
    orientation: 1,
    jet: (x, y) => ({ success: true, value: {
      p: F(x, y),
      u: [1, 0, 2 * x + y],
      v: [0, 1, x + 2 * y],
      uu: [0, 0, 2],
      uv: [0, 0, 1],
      vv: [0, 0, 2],
    } }),
  };
  const side = (available: boolean): IAutoMovieConstructionKnownPortSide =>
    ({
      field,
      map: {
        domain: [0, 1],
        transverse: [0, 1],
        point: m,
        jet: (u: number, v: number) =>
          available ? { p: m(u, v), u: [1, v], v: [2 * v, u], uu: [0, 0], uv: [0, 1], vv: [2, 0] } : null,
      },
    }) as unknown as IAutoMovieConstructionKnownPortSide;
  const G = (u: number, v: number): AutoMovieVector3Tuple => F(...m(u, v));
  const close = (actual: readonly number[], expected: readonly number[], tolerance: number): void =>
    actual.forEach((x, i) => assert.ok(Math.abs(x - expected[i]!) < tolerance, `${i}: ${x} vs ${expected[i]}`));

  test("reads the composition's value and first derivatives", () => {
    const [u, v, h] = [0.4, -0.3, 1e-4];
    const jet = requireGeometryValue(constructionKnownPortPullback(side(true), u, v));
    close(jet.p, G(u, v), 1e-15);
    close(jet.u, G(u + h, v).map((x, i) => (x - G(u - h, v)[i]!) / (2 * h)), 1e-7);
    close(jet.v, G(u, v + h).map((x, i) => (x - G(u, v - h)[i]!) / (2 * h)), 1e-7);
  });

  test("reads the composition's second derivatives with the map's own Hessian", () => {
    const [u, v, h] = [0.4, -0.3, 1e-3];
    const jet = requireGeometryValue(constructionKnownPortPullback(side(true), u, v));
    const g = G(u, v);
    close(jet.uu, G(u + h, v).map((x, i) => (x - 2 * g[i]! + G(u - h, v)[i]!) / (h * h)), 1e-5);
    close(jet.vv, G(u, v + h).map((x, i) => (x - 2 * g[i]! + G(u, v - h)[i]!) / (h * h)), 1e-5);
    close(jet.uv, G(u + h, v + h).map((x, i) => (x - G(u + h, v - h)[i]! - G(u - h, v + h)[i]! + G(u - h, v - h)[i]!) / (4 * h * h)), 1e-5);
  });

  test("refuses a map without its second-order jet", () => {
    const failure = constructionKnownPortPullback(side(false), 0.4, -0.3);
    assert(!failure.success);
    assert.match(failure.errors[0]!.reason, /A known port has unavailable actual chart total2\./);
  });
});
