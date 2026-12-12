import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMesh } from "@automovie/interface";

import { readGeometryRefusal } from "../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidSplitClosed } from "./solidSplitClosed";

const cube: number[] = [0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 6, 7, 2, 7, 3, 0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5];
function mesh(indices: number[]): IAutoMovieMesh {
  const positions: number[] = [];
  for (let k: number = 0; k < 8; k++) positions.push(k & 1 ? 1 : 0, k & 2 ? 1 : 0, k & 4 ? 1 : 0);
  return { positions, normals: null, uvs: null, indices, skin: null };
}

describe("solidSplitClosed", () => {
  test("passes a closed outward solid through unchanged", () => {
    const m: IAutoMovieMesh = mesh(cube);
    assert.equal(requireGeometryValue(solidSplitClosed(m)), m);
  });

  test("reads an empty half as missing", () => {
    assert.equal(requireGeometryValue(solidSplitClosed(mesh([]))), null);
  });

  test("refuses an open, inverted or degenerate half", () => {
    assert.match(readGeometryRefusal(solidSplitClosed(mesh(cube.slice(3)))), /closed positive volume/);
    const inverted: number[] = [];
    for (let k: number = 0; k < cube.length; k += 3) inverted.push(cube[k]!, cube[k + 2]!, cube[k + 1]!);
    assert.match(readGeometryRefusal(solidSplitClosed(mesh(inverted))), /closed positive volume/);
  });
});
