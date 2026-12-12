import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMesh } from "@automovie/interface";

import { readGeometryRefusal } from "../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidSplitSplitByPlane } from "./solidSplitSplitByPlane";

/* Outward-wound cubes of half-width 1, centred at x = offset for each offset. */
function cubes(...offsets: number[]): IAutoMovieMesh {
  const positions: number[] = [];
  const indices: number[] = [];
  const faces: number[] = [0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 6, 7, 2, 7, 3, 0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5];
  for (const offset of offsets) {
    const base: number = positions.length / 3;
    for (let k: number = 0; k < 8; k++) positions.push(offset + (k & 1 ? 1 : -1), k & 2 ? 1 : -1, k & 4 ? 1 : -1);
    for (const f of faces) indices.push(base + f);
  }
  return { positions, normals: null, uvs: null, indices, skin: null };
}

const horizontal = { origin: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } };
const atHeight = (z: number) => ({ ...horizontal, origin: { x: 0, y: 0, z } });

const corner = (mesh: IAutoMovieMesh, k: number): [number, number, number] => [
  mesh.positions[3 * k]!,
  mesh.positions[3 * k + 1]!,
  mesh.positions[3 * k + 2]!,
];

/*
 * Require a closed, consistently wound, nondegenerate mesh of this volume in this
 * many connected pieces, with corners welded by exact position (a cap repeats its
 * rim's points as records of its own). Closed and consistently wound: every
 * directed welded edge occurs once and its reverse once. Volume: the divergence
 * theorem, the sum of the signed tetrahedra a . (b x c) / 6 over the faces.
 */
function assertSolid(mesh: IAutoMovieMesh, volume: number, count: number): void {
  const triangles: number[] = mesh.indices!;
  const directed: Map<string, number> = new Map();
  let sixfold: number = 0;
  const welded: Map<string, number> = new Map();
  const weld = (k: number): number => {
    const key: string = corner(mesh, k).join(",");
    const id: number = welded.get(key) ?? welded.size;
    welded.set(key, id);
    return id;
  };
  const parent: number[] = Array.from({ length: mesh.positions.length / 3 }, (_: unknown, k: number): number => k);
  const root = (k: number): number => (parent[k] === k ? k : (parent[k] = root(parent[k]!)));
  for (let first: number = 0; first < triangles.length; first += 3) {
    const t: number[] = [triangles[first]!, triangles[first + 1]!, triangles[first + 2]!];
    const w: number[] = t.map(weld);
    for (let e: number = 0; e < 3; e++) {
      const key: string = `${w[e]}>${w[(e + 1) % 3]}`;
      directed.set(key, (directed.get(key) ?? 0) + 1);
      parent[root(w[e]!)] = root(w[(e + 1) % 3]!);
    }
    const [a, b, c] = t.map((k: number): [number, number, number] => corner(mesh, k)) as [number, number, number][];
    const cross: number[] = [
      (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    ];
    assert(Math.hypot(cross[0]!, cross[1]!, cross[2]!) > 1e-12, "degenerate triangle");
    sixfold += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  for (const [key, n] of directed) {
    const [from, to] = key.split(">");
    assert.equal(n, 1, `edge ${key} repeats`);
    assert.equal(directed.get(`${to}>${from}`), 1, `edge ${key} is unpaired`);
  }
  assert(Math.abs(sixfold / 6 - volume) < 1e-12);
  const used: Set<number> = new Set(triangles.map((k: number): number => root(weld(k))));
  assert.equal(used.size, count);
}

/* The generalized winding number: the summed solid angles of the faces seen from p, over 4 pi (Van Oosterom and Strackee 1983). */
function winding(mesh: IAutoMovieMesh, p: [number, number, number]): number {
  const triangles: number[] = mesh.indices!;
  let total: number = 0;
  for (let first: number = 0; first < triangles.length; first += 3) {
    const [a, b, c] = [0, 1, 2].map((e: number): number[] =>
      corner(mesh, triangles[first + e]!).map((x: number, axis: number): number => x - p[axis]!),
    ) as [number[], number[], number[]];
    const la: number = Math.hypot(...a);
    const lb: number = Math.hypot(...b);
    const lc: number = Math.hypot(...c);
    const dot = (u: number[], v: number[]): number => u[0]! * v[0]! + u[1]! * v[1]! + u[2]! * v[2]!;
    const triple: number =
      a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) + a[1]! * (b[2]! * c[0]! - b[0]! * c[2]!) + a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!);
    total += 2 * Math.atan2(triple, la * lb * lc + dot(a, b) * lc + dot(b, c) * la + dot(c, a) * lb);
  }
  return total / (4 * Math.PI);
}

/* Signed area of the triangles lying on z = 0, positive when they face +z. */
function capArea(mesh: IAutoMovieMesh): number {
  const triangles: number[] = mesh.indices!;
  const xyz: number[] = mesh.positions;
  let doubled: number = 0;
  for (let first: number = 0; first < triangles.length; first += 3) {
    const a: number = triangles[first]! * 3;
    const b: number = triangles[first + 1]! * 3;
    const c: number = triangles[first + 2]! * 3;
    if (xyz[a + 2] !== 0 || xyz[b + 2] !== 0 || xyz[c + 2] !== 0) continue;
    doubled += (xyz[b]! - xyz[a]!) * (xyz[c + 1]! - xyz[a + 1]!) - (xyz[b + 1]! - xyz[a + 1]!) * (xyz[c]! - xyz[a]!);
  }
  return doubled / 2;
}

describe("solidSplitSplitByPlane", () => {
  test("caps both halves of a cube with opposite winding", () => {
    const { negative, positive } = requireGeometryValue(solidSplitSplitByPlane(cubes(0), horizontal));
    assert(negative);
    assert(positive);
    // Each half is 2 x 2 x 1, and the section is the 2 x 2 square.
    assertSolid(negative, 4, 1);
    assertSolid(positive, 4, 1);
    assert(Math.abs(capArea(negative) - 4) < 1e-12);
    assert(Math.abs(capArea(positive) + 4) < 1e-12);
    assert(Math.abs(winding(negative, [0, 0, -0.5]) - 1) < 1e-9);
    assert(Math.abs(winding(positive, [0, 0, 0.5]) - 1) < 1e-9);
    assert(Math.abs(winding(negative, [0, 0, 0.5])) < 1e-9);
    assert(Math.abs(winding(positive, [0, 0, -0.5])) < 1e-9);
  });

  test("replays the cut deterministically and owns both halves' buffers", () => {
    const cube: IAutoMovieMesh = cubes(0);
    const split = requireGeometryValue(solidSplitSplitByPlane(cube, horizontal));
    assert.deepEqual(requireGeometryValue(solidSplitSplitByPlane(cube, horizontal)), split);
    assert(split.negative);
    assert(split.positive);
    const source: number[] = [...cube.positions];
    const other: number[] = [...split.positive.positions];
    split.negative.positions[0] = 9;
    assert.deepEqual(cube.positions, source);
    assert.deepEqual(split.positive.positions, other);
  });

  test("keeps every disconnected component on its side", () => {
    const { negative, positive } = requireGeometryValue(solidSplitSplitByPlane(cubes(-3, 3), horizontal));
    assert(negative);
    assert(positive);
    assertSolid(negative, 8, 2);
    assertSolid(positive, 8, 2);
  });

  test("refuses a plane on a source vertex and returns null on an empty side", () => {
    assert.match(readGeometryRefusal(solidSplitSplitByPlane(cubes(0), atHeight(1))), /touches a source vertex/);
    const { negative, positive } = requireGeometryValue(solidSplitSplitByPlane(cubes(0), atHeight(2)));
    assert.equal(positive, null);
    assert(negative);
    assertSolid(negative, 8, 1);
  });

  test("retains an independently closed half when the opposite shell faces inward", () => {
    const mesh = cubes(-3, 3);
    for (let first = 36; first < mesh.indices!.length; first += 3) {
      const indices = mesh.indices!;
      [indices[first + 1], indices[first + 2]] = [
        indices[first + 2]!,
        indices[first + 1]!,
      ];
    }
    const result = solidSplitSplitByPlane(mesh, {
      origin: { x: 0, y: 0, z: 0 },
      normal: { x: 1, y: 0, z: 0 },
    });
    assert.ok(!result.success);
    assert.match(result.errors[0]?.reason ?? "", /closed positive volume/);
    assert.ok(result.value?.negative);
    assert.equal(result.value.positive, null);
    assertSolid(result.value.negative, 8, 1);
  });
});
