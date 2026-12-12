import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMesh } from "@automovie/interface";

import type { ISolidSplitBoundaryEdge } from "./ISolidSplitBoundaryEdge";

import { MOTION_KEY_ZERO } from "../exact-polynomials/motionKeyFraction";
import { readGeometryRefusal } from "../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidSplitWriteCaps } from "./solidSplitWriteCaps";
import { solidSplitWriteMesh } from "./solidSplitWriteMesh";

/* Directed rim edges keyed by their start, as the split records them. */
function rim(...rings: [number, number][][]): Map<string, ISolidSplitBoundaryEdge> {
  const boundary: Map<string, ISolidSplitBoundaryEdge> = new Map();
  for (const ring of rings)
    ring.forEach(([x, y]: [number, number], k: number): void => {
      const [ex, ey] = ring[(k + 1) % ring.length]!;
      boundary.set(`${x},${y}`, { from: { point: { x, y, z: 0 }, normal: null, uv: null, distance: MOTION_KEY_ZERO }, end: `${ex},${ey}` });
    });
  return boundary;
}

function signedArea(mesh: IAutoMovieMesh): number {
  const p: number[] = mesh.positions;
  const t: number[] = mesh.indices!;
  let doubled: number = 0;
  for (let k: number = 0; k < t.length; k += 3) {
    const [a, b, c] = [t[k]! * 3, t[k + 1]! * 3, t[k + 2]! * 3];
    doubled += (p[b]! - p[a]!) * (p[c + 1]! - p[a + 1]!) - (p[b + 1]! - p[a + 1]!) * (p[c]! - p[a]!);
  }
  return doubled / 2;
}

const empty = (): IAutoMovieMesh => ({ positions: [], normals: null, uvs: null, indices: [], skin: null });
const up = { x: 0, y: 0, z: 1 };
const origin = { x: 0, y: 0, z: 0 };

describe("solidSplitWriteCaps", () => {
  test("closes one rim with the same triangles facing either way", () => {
    const negative = solidSplitWriteMesh(empty());
    const positive = solidSplitWriteMesh(empty());
    requireGeometryValue(solidSplitWriteCaps(rim([[0, 0], [2, 0], [2, 2], [0, 2]]), up, origin, negative, positive));
    assert.equal(signedArea(negative.mesh), 4);
    assert.equal(signedArea(positive.mesh), -4);
  });

  test("leaves a hole in a cap whose rim nests one of opposite winding", () => {
    const negative = solidSplitWriteMesh(empty());
    const positive = solidSplitWriteMesh(empty());
    const outer: [number, number][] = [[-2, -2], [2, -2], [2, 2], [-2, 2]];
    const hole: [number, number][] = [[-1, -1], [-1, 1], [1, 1], [1, -1]];
    requireGeometryValue(solidSplitWriteCaps(rim(outer, hole), up, origin, negative, positive));
    assert.equal(signedArea(negative.mesh), 12);
    assert.equal(signedArea(positive.mesh), -12);
  });

  test("refuses an open rim and a rim wound against its nesting", () => {
    const writers = () => [solidSplitWriteMesh(empty()), solidSplitWriteMesh(empty())] as const;
    const open = rim([[0, 0], [1, 0], [0, 1]]);
    open.delete("1,0");
    assert.match(readGeometryRefusal(solidSplitWriteCaps(open, up, origin, ...writers())), /disjoint closed rims/);
    assert.match(readGeometryRefusal(solidSplitWriteCaps(rim([[0, 0], [0, 1], [1, 0]]), up, origin, ...writers())), /inconsistent rim winding/);
  });
});
