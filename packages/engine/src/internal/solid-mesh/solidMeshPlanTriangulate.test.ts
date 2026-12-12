import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidMeshConstraints, IAutoMovieSolidMeshPlan } from "@automovie/interface";

import { solidMeshPlanTriangulate } from "./solidMeshPlanTriangulate";

const period: number = 2 * Math.PI;
const n: number = 8;
const inside = (u: number): boolean => u > 0 && u < 1;

/* Two periodic cycles of n points at u = 0 and u = 1, the first rotated by `offset` steps. */
function annulus(offset: number): {
  points: Map<number, readonly [number, number]>;
  constraints: IAutoMovieSolidMeshConstraints.ISegment[];
} {
  const points: Map<number, readonly [number, number]> = new Map();
  for (let k: number = 0; k < n; ++k) points.set(k, [0, (period * ((k + offset) % n)) / n]);
  for (let k: number = 0; k < n; ++k) points.set(n + k, [1, (period * k) / n]);
  const constraints: IAutoMovieSolidMeshConstraints.ISegment[] = [];
  for (const base of [0, n])
    for (let k: number = 0; k < n; ++k) {
      const a: number = base + k;
      const b: number = base + ((k + 1) % n);
      constraints.push({ a, b, turn: Math.round((points.get(a)![1] - points.get(b)![1]) / period) });
    }
  return { points, constraints };
}

describe("solidMeshPlanTriangulate", () => {
  test("bridges two periodic cycles into 2n positive triangles that tile the annulus", () => {
    for (const offset of [4, 3, 0])
      for (const scale of [1, 40]) {
        const label: string = `offset ${offset} scale ${scale}`;
        const { points, constraints } = annulus(offset);
        const result: IAutoMovieSolidMeshPlan.IResult = solidMeshPlanTriangulate(
          points,
          constraints,
          inside,
          period,
          true,
          undefined,
          scale,
        );
        assert(result.success, result.success ? label : `${label}: ${readGeometryFailureReason(result)}`);
        // A strip between two n-gons has n + n triangles; the lifted charts tile the 1 x 2 pi annulus.
        assert.equal(result.value.triangles.length, 2 * n, `${label} triangles`);
        let total: number = 0;
        for (const triangle of result.value.triangles) {
          const [a, b, c] = triangle.vertices.map((id: number, k: number): [number, number] => [
            points.get(id)![0],
            points.get(id)![1] + triangle.lifts[k]! * period,
          ]) as [[number, number], [number, number], [number, number]];
          const area: number = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
          const span: number = Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]);
          assert(area > 0, `${label} area ${triangle.vertices.join("/")}`);
          assert(span < period / 2, `${label} span ${triangle.vertices.join("/")}`);
          total += area;
        }
        assert(nclose(total, period, 1e-12 * period), `${label} total`);
      }
  });

  test("refuses when every bridge edge is occupied", () => {
    const { points, constraints } = annulus(0);
    const occupied: Set<string> = new Set();
    for (let a: number = 0; a < n; ++a) for (let b: number = n; b < 2 * n; ++b) occupied.add(`${a}/${b}`);
    const blocked: IAutoMovieSolidMeshPlan.IResult = solidMeshPlanTriangulate(points, constraints, inside, period, true, occupied);
    assert.ok(!blocked.success);
    assert.deepEqual(blocked.errors.map(({ type, reason }) => [type, reason]), [
      ["construction", "visibility left a kept boundary without an admitted component bridge"],
    ]);
  });

  test("refuses a constraint with a missing endpoint", () => {
    const constraint: IAutoMovieSolidMeshConstraints.ISegment = { a: 0, b: 1, turn: 0 };
    const invalid: IAutoMovieSolidMeshPlan.IResult = solidMeshPlanTriangulate(
      new Map<number, readonly [number, number]>([[0, [0, 0]]]),
      [constraint],
      (): boolean => true,
    );
    assert.ok(!invalid.success);
    const fault: IAutoMovieSolidMeshPlan.IError = invalid.errors[0]!;
    assert.equal(fault.type, "construction");
    assert.equal(fault.path, "$input.constraints[0]");
    assert.deepEqual(fault.value, constraint);
    assert.equal(fault.reason, "constraint 0 has an unavailable endpoint or invalid turn");
  });
});
