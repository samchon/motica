import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieConstraintError,
  IAutoMovieFluidDomain,
  IAutoMovieServiceNode,
  IAutoMovieVector3,
} from "@automovie/interface";

import { cellOf } from "./cellOf";

const DOMAIN: Pick<IAutoMovieFluidDomain, "id" | "grid"> = {
  id: "floor",
  grid: { columns: 3, rows: 2, cellX: 0.5, cellZ: 0.25, origin: { x: 1, y: 0, z: 2 } },
};
const PATH: string = "$input.network.nodes[0].position";

function at(x: number, z: number): Pick<IAutoMovieServiceNode, "id" | "position"> {
  return { id: "gully", position: { x, y: 9, z } };
}

void test("reads the lattice cell under a node's plan position", (): void => {
  const origin: ReturnType<typeof cellOf> = cellOf(DOMAIN, at(1, 2), "z", PATH);
  const inside: ReturnType<typeof cellOf> = cellOf(DOMAIN, at(2.2, 2.3), "z", PATH);
  assert.equal(origin.success, true);
  assert.deepEqual(origin.value, { column: 0, row: 0 });
  assert.equal(inside.success, true);
  assert.deepEqual(inside.value, { column: 2, row: 1 });
});

void test("refuses a node off the lattice", (): void => {
  const outside: readonly IAutoMovieVector3[] = [
    { x: 0.9, y: 9, z: 2 },
    { x: 2.5, y: 9, z: 2 },
    { x: 1, y: 9, z: 2.5 },
  ];
  for (const point of outside) {
    const result: ReturnType<typeof cellOf> = cellOf(DOMAIN, at(point.x, point.z), "z", PATH);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors.length, 1);
    const finding: IAutoMovieConstraintError = result.errors[0]!;
    assert.equal(finding.path, PATH);
    assert.equal(finding.kind, "range");
    assert.deepEqual(finding.value, point);
    assert.deepEqual(finding.location?.point, point);
    assert.match(finding.reason, /node "gully" stands off the lattice of fluid domain "floor"/);
  }
});
