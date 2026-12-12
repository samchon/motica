import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanCalibrationBone,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieHumanWebInput,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
  IAutoMovieSolidSurface,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { humanBodyWebBuild } from "../../body-anatomy/body-web/humanBodyWebBuild";
import { humanFootPath } from "../../foot/foot-path/humanFootPath";
import { humanFootPathMinimum } from "../../foot/foot-path/humanFootPathMinimum";
import { humanFootSurfaceDerive } from "../../foot/foot-surface/humanFootSurfaceDerive";
import { humanLoftMeshCreate } from "../../loft-sampling/loft-mesh/humanLoftMeshCreate";
import { humanLoftMeshSampled } from "../../loft-sampling/loft-mesh/humanLoftMeshSampled";
import { humanNeckSurfaceSamplingSection } from "../../neck/neck-surface-sampling/humanNeckSurfaceSamplingSection";
import { humanNeckSurfaceDerive } from "../../neck/neck-surface/humanNeckSurfaceDerive";
import { humanBodyRootsNormal } from "../../root-attachment/body-roots/humanBodyRootsNormal";
import { humanBodyRootsTrim } from "../../root-attachment/body-roots/humanBodyRootsTrim";
import { humanTrunkNeckSeatLayer } from "../../trunk/trunk-neck-seat/humanTrunkNeckSeatLayer";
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
      { y: 0, coefficients: [0, 1, 0, 0, 0, 1], slopes: [0, 0, 0, 0, 0, 0] },
      { y: 1, coefficients: [0, 1, 0, 0, 0, 1], slopes: [0, 0, 0, 0, 0, 0] },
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

test("a complete grid keeps its warning order and its original triangle diagonals", (): void => {
  const context: IAutoMovieHumanSurfaceContext =
    surface(missing, (): boolean => false, 0);
  const result: ReturnType<typeof humanLoftMeshSampled> =
    humanLoftMeshSampled(context.chains.get("rim")!, [0, 1], 4);
  assert.ok(result.success);
  assert.deepEqual(result.warnings?.map((w: IAutoMovieGeometryError): unknown => w.value), [[0, 0], [1, 0]]);
  assert.deepEqual(result.value.indices, [
    0, 4, 5, 0, 5, 1,
    1, 5, 6, 1, 6, 2,
    2, 6, 7, 2, 7, 3,
    3, 7, 4, 3, 4, 0,
  ]);
});

test("the foot minimum retains its best measured point before a missing phase", (): void => {
  const context: IAutoMovieHumanSurfaceContext =
    surface(missing, (_s: number, t: number): boolean => t > 0, 0);
  const result: ReturnType<typeof humanFootPathMinimum> = humanFootPathMinimum(
    { chain: context.chains.get("rim")!, station: 0.5 },
    (): number => 1,
  );
  assert.ok(!result.success);
  assert.strictEqual(result.errors[0], missing);
  assert.deepEqual(result.warnings, [{ ...near, value: [0.5, 0] }]);
  assert.deepEqual(result.value, { phase: 0, point: [1, 0.5, 0], score: 1 });
});

test("the foot path cannot close across a missing phase", (): void => {
  const context: IAutoMovieHumanSurfaceContext =
    surface(missing, (_s: number, t: number): boolean => t > 1, 0);
  const result: ReturnType<typeof humanFootPath> = humanFootPath(
    { chain: context.chains.get("rim")!, station: 0.5 },
    [0, 1, 2],
    0.001,
  );
  assert.ok(!result.success);
  assert.strictEqual(result.errors[0], missing);
  assert.deepEqual(result.warnings, [{ ...near, value: [0.5, 0] }]);
  assert.equal(result.value, null);
});

test("a neck section needs both the display ring and the dense perimeter", (): void => {
  const context: IAutoMovieHumanSurfaceContext =
    surface(missing, (_s: number, t: number): boolean => t > 1, 0);
  const result: ReturnType<typeof humanNeckSurfaceSamplingSection> =
    humanNeckSurfaceSamplingSection(context.chains.get("rim")!, 0.5, 0.5, [0, 1], 0.001);
  assert.ok(!result.success);
  assert.strictEqual(result.errors[0], missing);
  assert.deepEqual(result.warnings, [{ ...near, value: [0.5, 0] }]);
  assert.equal(result.value, null);
});

function staleFrame(): IAutoMovieHumanSurfaceContext {
  const context: IAutoMovieHumanSurfaceContext = surface(missing, (): boolean => false, 0);
  const chain: IAutoMovieLoftChain = context.chains.get("rim")!;
  const frame: IAutoMovieLoftSectionFrame = {
    origin: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1],
  };
  chain.layers[0]!.frameSource = {
    axis: { at: (): IAutoMovieLoftSectionFrame => frame, jet: (): null => null },
    station: -1,
    frame,
    jet: null,
  };
  return context;
}

/** Unit-radius rings with a linear centre path in the station coordinate. */
function tube(name: string, from: number, to: number, slope: number): IAutoMovieLoftChain {
  return {
    name,
    order: 1,
    rule: "polar",
    samples: 8,
    layers: [from, to].map((y: number): IAutoMovieLoftChain.ILayer => ({
      y,
      coefficients: [slope * y, 1, 0, 0, 0, 1],
      slopes: [slope, 0, 0, 0, 0, 0],
    })),
  };
}

test("a complete foot shares the measured midfoot contour between frozen modules", (): void => {
  const skeleton: IAutoMovieHumanCalibrationBone[] = [];
  for (const side of ["left", "right"])
    for (const [bone, x] of [
      ["Foot", 0], ["Midfoot", 0.5], ["HalluxProximal", 0.8], ["Toe5Proximal", 0.9],
    ] as const)
      skeleton.push({
        bone: side + bone, parent: null, position: [x, 1, 0], toward: [1, 1, 0], tip: null,
      });
  const body: IAutoMovieHumanBodyCalibration = {
    stature: 1,
    chains: [tube("foot.left", 0, 1, 1), tube("foot.right", 0, 1, 1)],
    skeleton, events: [], poles: [], apertures: [], eyes: [],
  };
  const result: ReturnType<typeof humanFootSurfaceDerive> = humanFootSurfaceDerive(body, 0.001);
  assert.ok(result.success);
  for (const foot of [result.value.left, result.value.right]) {
    assert.deepEqual(foot.hindfoot.paths.at(-1), foot.forefoot.paths[0]);
    assert.ok(Math.abs(foot.forefoot.paths[0]!.stationMm - 0.5) < 1e-12);
    assert.ok(Object.isFrozen(foot.hindfoot.paths[0]!.points));
    assert.equal(foot.support.minimumHeight, 0);
  }
});

test("a complete neck samples the requested heights once in metres", (): void => {
  const body: IAutoMovieHumanBodyCalibration = {
    stature: 10,
    chains: [tube("upper", 0, 1, 0), tube("head", 1, 9, 0)],
    poles: [{ chain: "head.upper", end: "top", point: [0, 10, 0], critical: true }],
    events: [], apertures: [], eyes: [],
  };
  const result: ReturnType<typeof humanNeckSurfaceDerive> =
    humanNeckSurfaceDerive(body, 0.001, null, 4);
  assert.ok(result.success);
  assert.equal(result.value.sections.length, 4);
  assert.equal(result.value.sections[1]!.stationMm, 3);
  assert.equal(result.value.sections[1]!.centre[1], 0.003);
  assert.equal(result.value.visibleLength, 0.004);
  assert.equal(result.value.headSections.length, 2);
  assert.deepEqual(result.value.crown.point, [0, 0.01, 0]);
});

test("a stale retained frame refuses the normal after the skin samples succeed", (): void => {
  const chain: IAutoMovieLoftChain = staleFrame().chains.get("rim")!;
  const result: ReturnType<typeof humanBodyRootsNormal> = humanBodyRootsNormal(chain, 0.5, 0);
  assert.ok(!result.success);
  assert.equal(result.errors[0]!.path, "$input.frameSource");
  assert.equal(result.errors[0]!.value, 0);
  assert.deepEqual(result.warnings?.at(-1), { ...near, value: [0.5, 0] });
  assert.equal(result.value, null);
});

test("a stale neck station cannot supply a boundary layer", (): void => {
  const chain: IAutoMovieLoftChain = staleFrame().chains.get("rim")!;
  const result: ReturnType<typeof humanTrunkNeckSeatLayer> = humanTrunkNeckSeatLayer(chain);
  assert.ok(!result.success);
  assert.equal(result.errors[0]!.path, "$input.frameSource");
  assert.equal(result.errors[0]!.value, 0);
  assert.equal(result.value, null);
});

test("a missing pole axis cannot leave an open loft after the section reads", (): void => {
  const context: IAutoMovieHumanSurfaceContext = staleFrame();
  const result: ReturnType<typeof humanBodySurfaceLoft> =
    humanBodySurfaceLoft(context, context.chains.get("rim")!, new Map());
  assert.ok(!result.success);
  assert.equal(result.errors[0]!.path, "$input.frameSource");
  assert.equal(result.errors[0]!.value, 0);
  assert.ok(result.warnings?.length);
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

for (const stage of ["parent", "child"] as const)
  test(`a refused ${stage} section cannot publish web geometry`, (): void => {
    const gap: IAutoMovieGeometryError = {
      ...missing,
      path: `$input.${stage}`,
      reason: "The web cannot reach its adjacent section.",
    };
    const parent: IAutoMovieHumanSurfaceContext =
      surface(gap, (s: number): boolean => stage === "parent" && s > 0, 0);
    const child: IAutoMovieHumanSurfaceContext =
      surface(gap, (_s: number, t: number): boolean => stage === "child" && t > 0, 0);
    parent.mesh.positions.push(1, 0, 0, 1, 0, 1);
    const input: IAutoMovieHumanWebInput = {
      mesh: parent.mesh,
      coordinates: [0, 0, 0, 0, 0, 1],
      chain: (): IAutoMovieLoftChain => child.chains.get("rim")!,
      index: (): number => 1,
      parent: parent.chains.get("rim")!,
      down: true,
      phase: new Map([[0, 0], [1, 1]]),
      shares: [{ name: "finger", arcs: [[0, 1]] }],
    };
    const result: ReturnType<typeof humanBodyWebBuild> = humanBodyWebBuild(input);
    assert.ok(!result.success);
    assert.strictEqual(result.errors[0], gap);
    assert.deepEqual(result.warnings?.map((w: IAutoMovieGeometryError): unknown => w.value),
      stage === "parent" ? [[0, 0]] : [[0, 0], [0.05, 0], [1, 0]]);
    assert.equal(result.value, null);
    assert.deepEqual(parent.mesh.positions, [1, 0, 0, 1, 0, 1]);
    assert.deepEqual(parent.mesh.indices, []);
    assert.deepEqual(input.coordinates, [0, 0, 0, 0, 0, 1]);
  });
