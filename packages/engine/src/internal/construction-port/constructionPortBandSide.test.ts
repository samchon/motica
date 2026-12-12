import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieSolidSurface } from "@automovie/interface";


import type { IConstructionPortBandCurve2 } from "./IConstructionPortBandCurve2";
import type { IConstructionPortBandJet2 } from "./IConstructionPortBandJet2";
import { constructionPortBandSide } from "./constructionPortBandSide";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";

describe("constructionPortBandSide", () => {
  // F(u, v) = (u, v, u² + u v + v²) with its exact 2-jet.
  const F = (u: number, v: number): AutoMovieVector3Tuple => [u, v, u * u + u * v + v * v];
  const surface: IAutoMovieSolidSurface = {
    name: "paraboloid",
    orientation: 1,
    jet: (u, v) => ({ success: true, value: {
      p: F(u, v),
      u: [1, 0, 2 * u + v],
      v: [0, 1, u + 2 * v],
      uu: [0, 0, 2],
      uv: [0, 0, 1],
      vv: [0, 0, 2],
    } }),
  };
  // Chart curves x(c) and m(c) as quadratics read at c = 0.
  const x: IConstructionPortBandCurve2 = { p: [0.3, -0.2], d1: [0.5, 0.4], d2: [-0.6, 0.2] };
  const m: IConstructionPortBandCurve2 = { p: [0.7, 0.1], d1: [-0.3, 0.9], d2: [0.4, -0.5] };
  const curve = (k: IConstructionPortBandCurve2, c: number): [number, number] => [
    k.p[0] + k.d1[0] * c + (k.d2[0] * c * c) / 2,
    k.p[1] + k.d1[1] * c + (k.d2[1] * c * c) / 2,
  ];
  const nodes: readonly (readonly [number, number])[] = [
    [0, 6],
    [0.5, -8],
    [1, 3],
  ];
  // The side G(t, c) = Σ κ F(x(c) + λ t m(c)) read directly.
  const G = (t: number, c: number): AutoMovieVector3Tuple => {
    const out: AutoMovieVector3Tuple = [0, 0, 0];
    for (const [lambda, kappa] of nodes) {
      const a = curve(x, c);
      const b = curve(m, c);
      const q = F(a[0] + lambda * t * b[0], a[1] + lambda * t * b[1]);
      for (let i = 0; i < 3; i++) out[i] += kappa * q[i]!;
    }
    return out;
  };
  const close = (actual: readonly number[], expected: readonly number[], tolerance: number): void =>
    actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]!) < tolerance, `${i}: ${value} vs ${expected[i]}`));

  test("reads the side value and its first derivatives in t and c", () => {
    const t = 0.4;
    const j: IConstructionPortBandJet2 = requireGeometryValue(constructionPortBandSide(surface, x, m, t, nodes));
    const h = 1e-4;
    close(j.p, G(t, 0), 1e-12);
    close(j.s, G(t + h, 0).map((v, i) => (v - G(t - h, 0)[i]!) / (2 * h)), 1e-7);
    close(j.v, G(t, h).map((v, i) => (v - G(t, -h)[i]!) / (2 * h)), 1e-7);
  });

  test("reads the side's second derivatives", () => {
    const t = 0.4;
    const j: IConstructionPortBandJet2 = requireGeometryValue(constructionPortBandSide(surface, x, m, t, nodes));
    const h = 1e-3;
    const g0 = G(t, 0);
    close(j.ss, G(t + h, 0).map((v, i) => (v - 2 * g0[i]! + G(t - h, 0)[i]!) / (h * h)), 1e-5);
    close(j.vv, G(t, h).map((v, i) => (v - 2 * g0[i]! + G(t, -h)[i]!) / (h * h)), 1e-5);
    close(
      j.sv,
      G(t + h, h).map((v, i) => (v - G(t + h, -h)[i]! - G(t - h, h)[i]! + G(t - h, -h)[i]!) / (4 * h * h)),
      1e-5,
    );
  });

  test("reads nothing without nodes", () => {
    const zero: AutoMovieVector3Tuple = [0, 0, 0];
    assert.deepEqual(requireGeometryValue(constructionPortBandSide(surface, x, m, 0.4, [])), { p: zero, s: zero, v: zero, ss: zero, sv: zero, vv: zero });
  });
});
