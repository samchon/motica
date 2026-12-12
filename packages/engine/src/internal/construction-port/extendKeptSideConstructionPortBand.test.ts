import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieSolidSurface } from "@automovie/interface";


import type { IConstructionPortBandCurve2 } from "./IConstructionPortBandCurve2";
import type { IConstructionPortBandJet2 } from "./IConstructionPortBandJet2";
import { extendKeptSideConstructionPortBand } from "./extendKeptSideConstructionPortBand";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";

describe("extendKeptSideConstructionPortBand", () => {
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
  const edge: IConstructionPortBandCurve2 = { p: [0.3, -0.2], d1: [0.5, 0.4], d2: [-0.6, 0.2] };
  const direction: IConstructionPortBandCurve2 = { p: [0.7, 0.1], d1: [-0.3, 0.9], d2: [0.4, -0.5] };
  const curve = (k: IConstructionPortBandCurve2, c: number): [number, number] => [
    k.p[0] + k.d1[0] * c + (k.d2[0] * c * c) / 2,
    k.p[1] + k.d1[1] * c + (k.d2[1] * c * c) / 2,
  ];
  // σ(s) = s (1 + 3 s) / (1 + 3 s + 6 s²) and Hestenes' reflection nodes.
  const sigma = (s: number): number => (s + 3 * s * s) / (1 + 3 * s + 6 * s * s);
  const H = (s: number, c: number): AutoMovieVector3Tuple => {
    const out: AutoMovieVector3Tuple = [0, 0, 0];
    for (const [lambda, kappa] of [
      [0, 6],
      [0.5, -8],
      [1, 3],
    ] as const) {
      const a = curve(edge, c);
      const b = curve(direction, c);
      const q = F(a[0] + lambda * sigma(s) * b[0], a[1] + lambda * sigma(s) * b[1]);
      for (let i = 0; i < 3; i++) out[i] += kappa * q[i]!;
    }
    return out;
  };
  const close = (actual: readonly number[], expected: readonly number[], tolerance: number): void =>
    actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]!) < tolerance, `${i}: ${value} vs ${expected[i]}`));

  test("reads the reflected side through σ with its first derivatives", () => {
    const s = 0.35;
    const j: IConstructionPortBandJet2 = requireGeometryValue(extendKeptSideConstructionPortBand(surface, edge, direction, s));
    const h = 1e-4;
    close(j.p, H(s, 0), 1e-12);
    close(j.s, H(s + h, 0).map((v, i) => (v - H(s - h, 0)[i]!) / (2 * h)), 1e-7);
    close(j.v, H(s, h).map((v, i) => (v - H(s, -h)[i]!) / (2 * h)), 1e-7);
  });

  test("reads the second derivatives through the chain rule on σ", () => {
    const s = 0.35;
    const j: IConstructionPortBandJet2 = requireGeometryValue(extendKeptSideConstructionPortBand(surface, edge, direction, s));
    const h = 1e-3;
    const g0 = H(s, 0);
    close(j.ss, H(s + h, 0).map((v, i) => (v - 2 * g0[i]! + H(s - h, 0)[i]!) / (h * h)), 1e-5);
    close(j.vv, H(s, h).map((v, i) => (v - 2 * g0[i]! + H(s, -h)[i]!) / (h * h)), 1e-5);
    close(
      j.sv,
      H(s + h, h).map((v, i) => (v - H(s + h, -h)[i]! - H(s - h, h)[i]! + H(s - h, -h)[i]!) / (4 * h * h)),
      1e-5,
    );
  });

  test("reads the rail itself at share zero", () => {
    close(requireGeometryValue(extendKeptSideConstructionPortBand(surface, edge, direction, 0)).p, F(0.3, -0.2), 1e-12);
  });
});
