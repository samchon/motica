import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { humanBodyRootsNormal } from "./humanBodyRootsNormal";

test("a missing phase retains earlier normal probes in sampling order", (): void => {
  const error: IAutoMovieGeometryError = {
    domain: "geometry",
    kind: "surface",
    severity: "error",
    path: "$input.t",
    value: -0.001,
    expected: "A phase on the measured chart.",
    reason: "The patch ends at zero.",
    fix: "Move the root inside the patch.",
  };
  const chain: IAutoMovieLoftChain = {
    name: "patch",
    order: 1,
    rule: "polar",
    samples: 4,
    layers: [
      { y: 0, coefficients: [1, 1], slopes: [0, 0] },
      { y: 1, coefficients: [1, 1], slopes: [0, 0] },
    ],
    solid: {
      stations: [0, 1],
      surface: {
        name: "patch",
        orientation: 1,
        jet(s: number, t: number): ReturnType<IAutoMovieSolidSurface["jet"]> {
          const warnings: IAutoMovieGeometryError[] = [{
            ...error, severity: "warning", reason: "Near the chart edge.", value: [s, t],
          }];
          return t < 0
            ? { success: false, value: null, errors: [error], warnings }
            : {
                success: true,
                warnings,
                value: {
                  p: [1, s, t], u: [0, 1, 0], v: [0, 0, 1],
                  uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
                },
              };
        },
      },
    },
  };
  const result: ReturnType<typeof humanBodyRootsNormal> = humanBodyRootsNormal(chain, 0.5, 0);
  assert.ok(!result.success);
  assert.strictEqual(result.errors[0], error);
  assert.deepEqual(result.warnings?.map((w: IAutoMovieGeometryError): unknown => w.value), [
    [0.55, 0], [0.45, 0], [0.5, 0.001], [0.5, -0.001],
  ]);
});
