import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieConstructionSplitBand, IAutoMovieSolidSurface } from "@automovie/interface";


import { constructionSplitRealizeFanLoop } from "./constructionSplitRealizeFanLoop";

describe("constructionSplitRealizeFanLoop", () => {
  // The unit cylinder (cos v, sin v, u).
  const host: IAutoMovieSolidSurface = {
    name: "host",
    orientation: 1,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [Math.cos(v), Math.sin(v), u],
        u: [0, 0, 1],
        v: [-Math.sin(v), Math.cos(v), 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [-Math.cos(v), -Math.sin(v), 0],
      },
    }),
  };
  // Four columns: one over phases 0..1, then three over phases 3..4.
  const stretches: IAutoMovieConstructionSplitBand.IStretch[] = [
    { kind: "arc", from: 0, to: 1, columns: 1 },
    { kind: "arc", from: 3, to: 4, columns: 3 },
  ];
  const step: number = Math.PI / 2;
  const ring = (phase: number, rate: number) => ({
    p: [Math.cos(phase), Math.sin(phase), 7],
    d1: [-rate * Math.sin(phase), rate * Math.cos(phase), 0],
    d2: [-rate * rate * Math.cos(phase), -rate * rate * Math.sin(phase), 0],
  });
  const close = (actual: { p: readonly number[]; d1: readonly number[]; d2: readonly number[] }, expected: ReturnType<typeof ring>): void =>
    (["p", "d1", "d2"] as const).forEach((key) =>
      actual[key].forEach((v, i) => assert.ok(Math.abs(v - expected[key][i]!) < 1e-12, `${key}${i}: ${v} vs ${expected[key][i]}`)),
    );
  const loop = constructionSplitRealizeFanLoop(host, 7, stretches, 4);

  test("reads the first stretch's ring at a phase linear in the clock", () => {
    close(requireGeometryValue(loop(step / 4)), ring(0.25, 1 / step));
  });

  test("reads a later stretch from its own first column", () => {
    close(requireGeometryValue(loop(2.5 * step)), ring(3 + 1.5 / 3, 1 / (3 * step)));
  });

  test("wraps the clock into one turn", () => {
    close(requireGeometryValue(loop(-step / 2)), ring(3 + 2.5 / 3, 1 / (3 * step)));
    close(requireGeometryValue(loop(2 * Math.PI + step / 4)), ring(0.25, 1 / step));
  });
});
