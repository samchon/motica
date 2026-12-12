import assert from "node:assert/strict";
import { test } from "vitest";
import { readMissingGeometryRefusal } from "../../test/engine/geometry/readMissingGeometryRefusal";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieConicHermite } from "@automovie/interface";

import { create } from "./create";
import { value } from "./value";

// A G2 end of the quarter a = 2, b = 3, shoulder 1/2 (weight 1, own curvature 1/9) at shared curvature 1/20.
function patchOf(): IAutoMovieConicHermite.IPatch {
  const made = create(2, 3, 0.5, 0.05);
  if (!made.success || made.value === null) throw new Error("fixture end was not prepared");
  return made.value;
}

// The rational cubic by homogeneous de Casteljau, mapped to (extent - deficit X, height Y).
function cubic(patch: IAutoMovieConicHermite.IPatch, t: number): [number, number] {
  let row: number[][] = patch.points.map((p: readonly [number, number], i: number): number[] => [
    p[0] * patch.weights[i]!,
    p[1] * patch.weights[i]!,
    patch.weights[i]!,
  ]);
  while (row.length > 1)
    row = row.slice(1).map((q: number[], i: number): number[] => q.map((v: number, k: number): number => (1 - t) * row[i]![k]! + t * v));
  const [X, Y, W] = row[0]!;
  return [patch.extent - patch.deficit * (X! / W!), patch.height * (Y! / W!)];
}

test("reads the extent at the first end and the cubic's radius inside", (): void => {
  const patch = patchOf();
  assert.equal(requireGeometryValue(value(patch, 0)), 2);
  const [x, y] = cubic(patch, 1);
  assert.ok(Math.abs(requireGeometryValue(value(patch, patch.angle)) - Math.hypot(x, y)) < 1e-15);
  assert.match(readMissingGeometryRefusal(value(patch, 1)), /no admitted ray/);
});
