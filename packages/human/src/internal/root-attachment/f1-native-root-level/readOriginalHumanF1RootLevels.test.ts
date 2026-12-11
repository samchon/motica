import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftViewFullSource,
} from "@automovie/interface";

import { readOriginalHumanF1RootLevels } from "./readOriginalHumanF1RootLevels";

test("an unavailable derivative retains its source findings while the next chart still measures", (): void => {
  const error: IAutoMovieGeometryError = {
    domain: "geometry",
    kind: "surface",
    severity: "error",
    path: "parent.jet",
    value: 0,
    expected: "A regular tangent at the original anchor",
    reason: "The anchor has no tangent.",
    fix: "Inspect the original parent controls.",
  };
  const warning: IAutoMovieGeometryError = {
    ...error,
    severity: "warning",
    reason: "The section approaches a crease.",
  };
  const result: ReturnType<typeof readOriginalHumanF1RootLevels> =
    readOriginalHumanF1RootLevels(
      {
        basis: { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0] },
        metric: { station: 0, depth: 2, breadth: 2 },
        loop: {
          centre: { station: 0, phase: 0 },
          semi: { stationMetres: 0.001, phaseRadians: 1 },
          sense: 1,
        },
        count: 2,
      },
      {
        jet(s: number): ReturnType<IAutoMovieLoftViewFullSource.IReader["jet"]> {
          return s === 0
            ? { success: false, value: null, errors: [error], warnings: [warning] }
            : {
                success: true,
                warnings: [warning],
                value: {
                  p: [1, 0, 0], u: [1, 0, 0], v: [0, 1, 0],
                  uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
                },
              };
        },
      },
      [[0, 0], [1, 0]],
      [[0, 1, 0], [1, 0, 0]],
    );
  assert.deepEqual(result.levels, [1, 1]);
  assert.deepEqual(result.derivatives, [
    { success: false, value: null, errors: [error], warnings: [warning] },
    { success: true, value: -2, warnings: [warning] },
  ]);
});
