import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createConstructionWidths } from "./createConstructionWidths";
import type {
  IAutoMovieConstructionWidth,
  IAutoMovieConstructionWidths,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
} from "@automovie/interface";


function cylinderTrace(radius: number): IAutoMovieConstructionWidths.ITraced {
  const part: IAutoMovieSolidSurface = {
    name: "cylinder",
    orientation: 1,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => {
      const c: number = Math.cos(v);
      const s: number = Math.sin(v);
      return { success: true, value: {
        p: [radius * c, radius * s, u],
        u: [0, 0, 1],
        v: [-radius * s, radius * c, 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [-radius * c, -radius * s, 0],
      } };
    },
  };
  const points: IAutoMovieSolidIntersection.IPoint[] = Array.from(
    { length: 4 },
    (_: unknown, k: number): IAutoMovieSolidIntersection.IPoint => ({
      t: Math.PI * k / 2,
      phi: 0,
      s: k,
      face: 0,
      y: k,
      theta: 0,
      point: [radius, 0, k],
      tangent: [0, 0, 1],
      second: [0, 0, 0],
      rate: [1, 0, 1, 0],
      rate2: [0, 0, 0, 0],
      angle: 0,
    }),
  );
  return {
    part,
    diff: false,
    host: { name: "host", faces: [part], kept: () => ({ success: true, value: true }), across: () => ({ success: true, value: null }) },
    curve: {
      part: part.name,
      host: "host",
      parameter: { kind: "phase" },
      points,
      winding: 0,
      partWinding: 0,
      at: () => null,
    },
  };
}

function width(caps?: number[]): IAutoMovieConstructionWidth {
  return { type: "curvature", share: 0.5, cap: 0.0015, caps, end: null };
}

describe("createConstructionWidths", () => {
  const host: IAutoMovieConstructionWidth = { type: "chord", value: 0.001 };

  test("bounds cylindrical curvature widths by the smaller of the cap and radius share", () => {
    const caps: number[] = [0.001, 0.003, 0.001, 0.003];
    const cases: [number, number[] | undefined, number[]][] = [
      [100, caps, [1, 3, 1, 3]],
      [4, caps, [1, 2, 1, 2]],
      [100, undefined, [1.5, 1.5, 1.5, 1.5]],
    ];
    for (const [radius, table, expected] of cases) {
      const result = createConstructionWidths(width(table), host, true, cylinderTrace(radius));
      if (!result.success) assert.fail(readGeometryFailureReason(result));
      const law = result.value.part;
      if (typeof law === "function" || law.type !== "sampled")
        assert.fail("expected a sampled curvature width");
      // The curve tangent is axial, so the across-curve curvature is 1/r.
      expected.forEach((chord: number, index: number): void => {
        assert.ok(Math.abs(law.width(Math.PI * index / 2) - chord) <= 1e-9);
      });
    }
  });

  test("refuses a short curvature table and a nonpositive cap", () => {
    for (const caps of [[0.001, 0.002, 0.003], [0.001, 0, 0.001, 0.001]]) {
      const result = createConstructionWidths(width(caps), host, true, cylinderTrace(100));
      if (result.success) assert.fail("invalid curvature cap accepted");
      assert.match(readGeometryFailureReason(result), /curvature caps/);
    }
  });
});
