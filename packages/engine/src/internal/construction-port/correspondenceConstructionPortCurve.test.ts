import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionSplitBand,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";


import { correspondenceConstructionPortCurve } from "./correspondenceConstructionPortCurve";

describe("correspondenceConstructionPortCurve", (): void => {
  const surface: IAutoMovieSolidSurface = {
    name: "cylinder",
    orientation: 1,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: {
      p: [Math.cos(v), Math.sin(v), u],
      u: [0, 0, 1],
      v: [-Math.sin(v), Math.cos(v), 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [-Math.cos(v), -Math.sin(v), 0],
    } }),
  };
  const child: IAutoMovieConstructionSplitBand.ISide = { surface, station: 0, into: 1 };
  // A loop of radius 2 about the rail whose first chord is short.
  const angles: number[] = [0, 0.5, Math.PI, 1.5 * Math.PI];
  const loop: AutoMovieVector3Tuple[] = angles.map((a: number): AutoMovieVector3Tuple => [2 * Math.cos(a), 2 * Math.sin(a), 0]);

  test("reads each phase by angle round the rail for an angle parameter", (): void => {
    const read: ReturnType<typeof correspondenceConstructionPortCurve> = correspondenceConstructionPortCurve(child, loop, "angle");
    assert.ok(read.success);
    read.value.forEach((phase: number, k: number): void => assert.ok(Math.abs(phase - angles[k]!) < 1e-9, `${k}: ${phase}`));
  });

  test("reads each phase by share of length for a length parameter", (): void => {
    const read: ReturnType<typeof correspondenceConstructionPortCurve> = correspondenceConstructionPortCurve(child, loop, "length");
    assert.ok(read.success);
    // The short first chord holds 2 sin(1/4) of the loop's 2 sin(1/4) + 2 sin(π/2 - 1/4) + 2√2 length.
    const total: number = Math.sin(0.25) + Math.sin(Math.PI / 2 - 0.25) + Math.SQRT2;
    assert.ok(Math.abs(read.value[1]! - read.value[0]! - (2 * Math.PI * Math.sin(0.25)) / total) < 1e-2, `${read.value}`);
  });
  const rail: IAutoMovieGeometryError = {
    domain: "geometry",
    kind: "surface",
    severity: "warning",
    path: "rail",
    value: 0,
    expected: "A smooth station",
    reason: "The rail meets a seam.",
    fix: "Inspect the rail at its initial station.",
  };
  const jet: IAutoMovieGeometryError = { ...rail, path: "jet" };
  const refusal: IAutoMovieGeometryError = { ...rail, severity: "error", value: Math.PI / 16 };
  for (const mode of ["angle", "length"] as const) {
    test(`${mode} preserves ordered station and jet warnings on both branches`, (): void => {
      for (const blocked of [false, true]) {
        const side: IAutoMovieConstructionSplitBand.ISide = {
          ...child,
          along(phase: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
            if (blocked && phase > 0)
              return { success: false, value: null, errors: [refusal] };
            return { success: true, value: 0, warnings: phase === 0 ? [rail] : [] };
          },
          surface: {
            ...surface,
            jet(u: number, v: number): ReturnType<typeof surface.jet> {
              const sampled: ReturnType<typeof surface.jet> = surface.jet(u, v);
              return v === 0 ? { ...sampled, warnings: [jet] } : sampled;
            },
          },
        };
        const result: ReturnType<typeof correspondenceConstructionPortCurve> =
          correspondenceConstructionPortCurve(side, loop, mode);
        assert.deepEqual(result.warnings, [rail, jet]);
        assert.equal(result.success, !blocked);
        if (!result.success) {
          assert.equal(result.value, null);
          assert.equal(result.errors[0], refusal);
        } else assert.equal(result.value.length, loop.length);
      }
    });
  }
});
