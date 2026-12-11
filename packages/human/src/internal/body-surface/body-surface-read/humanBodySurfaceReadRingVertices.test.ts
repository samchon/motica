import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
  IAutoMovieSolidSurface,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { humanLoftMeshCreate } from "../../loft-sampling/loft-mesh/humanLoftMeshCreate";
import { humanLoftMeshSampled } from "../../loft-sampling/loft-mesh/humanLoftMeshSampled";
import { humanBodyRootsTrim } from "../../root-attachment/body-roots/humanBodyRootsTrim";
import { humanBodySurfaceLoft } from "../body-surface-loft/humanBodySurfaceLoft";
import { humanBodySurfaceReadRingVertices } from "./humanBodySurfaceReadRingVertices";

function surface(
  error: IAutoMovieGeometryError,
  outside: (s: number, t: number) => boolean,
  rim: number,
): IAutoMovieHumanSurfaceContext {
  const target: IAutoMovieLoftChain = {
    name: "rim",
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
        name: "rim",
        orientation: 1,
        jet(s: number, t: number): ReturnType<IAutoMovieSolidSurface["jet"]> {
          if (outside(s, t)) return { success: false, value: null, errors: [error] };
          return {
            success: true,
            warnings: t === rim ? [{ ...near, value: [s, t] }] : [],
            value: {
              p: [1, s, t], u: [0, 1, 0], v: [0, 0, 1],
              uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
            },
          };
        },
      },
    },
  };
  return {
    mesh: humanLoftMeshCreate(),
    chains: new Map([[target.name, target]]),
    events: [],
    poles: new Map(),
    boundaries: new Map(),
    tolerance: 0.1,
    apertures: [],
    details: [],
    indices: new Map([[target.name, 0]]),
    coordinates: [],
    roots: new Map(),
    ends: new Map(),
    holes: new Map(),
    rims: new Map(),
  };
}

const missing: IAutoMovieGeometryError = {
  domain: "geometry",
  kind: "surface",
  severity: "error",
  path: "$input.phase",
  value: 2,
  expected: "An address on the skin patch.",
  reason: "The requested phase is past the rim.",
  fix: "Choose a phase on this patch.",
};
const near: IAutoMovieGeometryError = {
  ...missing, severity: "warning", reason: "Near the rim.", value: 1,
};

test("an incomplete skin ring leaves no coordinates or vertices and keeps the admitted rings", (): void => {
  const context: IAutoMovieHumanSurfaceContext = surface(missing, (_s: number, t: number): boolean => t > 1, 1);
  const target: IAutoMovieLoftChain = context.chains.get("rim")!;
  const first: ReturnType<typeof humanBodySurfaceReadRingVertices> =
    humanBodySurfaceReadRingVertices(context, target, 0, [0, 1]);
  const second: ReturnType<typeof humanBodySurfaceReadRingVertices> =
    humanBodySurfaceReadRingVertices(context, target, 1, [0, 1, 2]);
  assert.deepEqual(first, { success: true, value: [0, 1], warnings: [{ ...near, value: [0, 1] }] });
  assert.deepEqual(second, { success: false, value: null, errors: [missing], warnings: [{ ...near, value: [1, 1] }] });
  assert.deepEqual(context.coordinates, [0, 0, 0, 0, 0, 1]);
  assert.deepEqual(context.mesh.positions, [1, 0, 0, 1, 0, 1]);
});

test("a refused midpoint keeps both endpoint findings and emits no part of a loft", (): void => {
  const gap: IAutoMovieGeometryError = {
    ...missing, path: "$input.station", value: 0.5, reason: "The chart has a gap at the midpoint.",
  };
  const context: IAutoMovieHumanSurfaceContext = surface(gap, (s: number): boolean => s === 0.5, 0);
  const result: ReturnType<typeof humanBodySurfaceLoft> =
    humanBodySurfaceLoft(context, context.chains.get("rim")!, new Map());
  assert.ok(!result.success);
  assert.strictEqual(result.errors[0], gap);
  assert.deepEqual(result.warnings?.map((warning: IAutoMovieGeometryError): unknown => warning.value), [[0, 0], [1, 0]]);
  assert.deepEqual(context.coordinates, []);
  assert.deepEqual(context.mesh.positions, []);
  assert.deepEqual(context.mesh.indices, []);
});

test("a grid stops before the missing row and retains its completed bands", (): void => {
  const gap: IAutoMovieGeometryError = {
    ...missing, path: "$input.station", value: 0.5, reason: "The chart has a gap at the midpoint.",
  };
  const context: IAutoMovieHumanSurfaceContext =
    surface(gap, (s: number): boolean => s === 0.5, 0);
  const result: ReturnType<typeof humanLoftMeshSampled> =
    humanLoftMeshSampled(context.chains.get("rim")!, [0, 0.25, 0.5, 1], 4);
  assert.ok(!result.success);
  assert.strictEqual(result.errors[0], gap);
  assert.deepEqual(result.warnings?.map((w: IAutoMovieGeometryError): unknown => w.value), [[0, 0], [0.25, 0]]);
  assert.equal(result.value.positions.length, 24);
  assert.equal(result.value.indices.length, 24);
  assert.deepEqual(result.value.indices.slice(0, 6), [0, 4, 5, 0, 5, 1]);
});

test("a missing projection keeps the earlier finding and produces no trim loop", (): void => {
  const context: IAutoMovieHumanSurfaceContext =
    surface(missing, (_s: number, t: number): boolean => t > 1, 0);
  const result: ReturnType<typeof humanBodyRootsTrim> =
    humanBodyRootsTrim(context.chains.get("rim")!, {
      forward: [1, 0, 0],
      lateral: [0, 0, 1],
      up: [0, 1, 0],
      points: [[0, 0], [1, 0], [0, 1]],
      window: [0, 2],
      box: [0, 0, 1, 1],
      grid: {
        origin: [0, 0],
        size: 2,
        columns: 1,
        rows: 1,
        cells: [[0, 1, 2]],
        bands: [[0, 1, 2]],
      },
    }, [0, 1]);
  assert.ok(!result.success);
  assert.strictEqual(result.errors[0], missing);
  assert.deepEqual(result.warnings, [{ ...near, value: [0, 0] }]);
  assert.equal(result.value, null);
});
