import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCubicBezierCurve64, IAutoMovieCurveGrid64 } from "@automovie/interface";

import { tessellate } from "./tessellate";

// Straight 3 mm paths along x at height z: the grid of two is the flat 3 by 1 mm strip.
const path = (z: number, scale: number = 1): IAutoMovieCubicBezierCurve64 => ({
  type: "cubicBezier",
  name: `path-${z}`,
  closed: false,
  unit: "mm",
  phaseUnit: "normalized",
  phaseIntervals: [1],
  spans: [
    [
      [0, 0, z],
      [scale, 0, z],
      [2 * scale, 0, z],
      [3 * scale, 0, z],
    ],
  ],
});
const input: IAutoMovieCurveGrid64.IInput = {
  name: "curve-grid",
  topologyDomain: "curve-grid-instance",
  stations: [0, 1],
  paths: [path(0), path(1)],
  resolutionMm: 1,
  guides: [0, 1],
  maxVertices: 128,
};
const area = (positions: number[], indices: number[]): number => {
  let sum: number = 0;
  for (let t: number = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k: number): number[] => positions.slice(3 * indices[t + k]!, 3 * indices[t + k]! + 3));
    const u: number[] = [0, 1, 2].map((k: number): number => b![k]! - a![k]!);
    const v: number[] = [0, 1, 2].map((k: number): number => c![k]! - a![k]!);
    sum += Math.hypot(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!) / 2;
  }
  return sum;
};

describe("tessellate", () => {
  test("covers the flat strip exactly, in metres, from path start to end and station to station", () => {
    const result = tessellate(input);
    assert.ok(result.success);
    const out = result.value;
    assert.ok(out.counts.vertices >= 4);
    assert.equal(out.counts.paths, 2);
    assert.equal(out.counts.inputSpans, 2);
    assert.equal(out.counts.triangles, out.mesh.indices!.length / 3);
    assert.equal(out.counts.omittedZeroAreaTriangles, 0);
    assert.ok(Math.abs(area(out.mesh.positions, out.mesh.indices!) - 3e-6) < 1e-18);
    for (let i: number = 0; i < out.mesh.positions.length; i += 3) {
      const [x, y, z] = out.mesh.positions.slice(i, i + 3);
      assert.ok(x! >= 0 && x! <= 0.003 + 1e-18 && y === 0 && z! >= 0 && z! <= 0.001 + 1e-18, `${i}`);
    }
    assert.ok(out.mesh.normals!.every(Number.isFinite));
    assert.deepEqual([out.parameters.path[0], out.parameters.path.at(-1)], [0, 1]);
    assert.deepEqual([out.parameters.station[0], out.parameters.station.at(-1)], [0, 1]);
    assert.equal(out.construction.units, "m");
  });

  test("refuses unnamed grids, unmatched paths and missing budgets", () => {
    for (const [bad, message] of [
      [{ name: " " }, /Named grid and physical instance domain required/],
      [{ topologyDomain: " " }, /Named grid and physical instance domain required/],
      [{ stations: [0] }, /Corresponding station paths required/],
      [{ paths: [path(0)], stations: [0] }, /Corresponding station paths required/],
      [{ resolutionMm: 0 }, /Positive spacing and vertex budget required/],
      [{ maxVertices: 3 }, /Positive spacing and vertex budget required/],
      [{ stations: [1, 1] }, /Increasing station coordinates required/],
      [{ guides: [2] }, /Normalized guide coordinates required/],
      [{ guides: [-0.1] }, /Normalized guide coordinates required/],
      [{ stationSamples: [2] }, /Additional station samples must lie inside the supported chart/],
      [{ paths: [{ ...path(0), closed: true }, path(1)] }, /Open normalized millimetre cubic paths required/],
      [{ paths: [{ ...path(0), phaseUnit: "mm" }, path(1)] }, /Open normalized millimetre cubic paths required/],
    ] as [Partial<IAutoMovieCurveGrid64.IInput>, RegExp][])
      refuses(tessellate({ ...input, ...bad }), message);
  });

  test("refuses a periodic grid without a complete period", () => {
    const periodic: IAutoMovieCurveGrid64.IInput = { ...input, paths: [path(0), path(1), path(2)], stations: [0, 1, 2] };
    for (const period of [0, 2])
      refuses(tessellate({ ...periodic, period }), /Explicit complete station period required/);
    refuses(tessellate({ ...input, period: 3 }), /Corresponding station paths required/);
  });

  test("refuses sampling beyond the vertex budget", () => {
    refuses(tessellate({ ...input, resolutionMm: 0.001, maxVertices: 8 }), /exceeds vertex budget/);
  });

  test("omits collapsed triangles of large finite geometry without non-finite normals", () => {
    const result = tessellate({ ...input, paths: [path(0, 1e200), path(1e200, 1e200)], resolutionMm: 1e200 });
    assert.ok(result.success);
    const large = result.value;
    assert.ok(large.counts.omittedZeroAreaTriangles > 0);
    assert.ok(large.mesh.normals!.every(Number.isFinite));
  });
});

function refuses(result: ReturnType<typeof tessellate>, reason: RegExp): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.match(result.errors[0]!.reason, reason);
}
