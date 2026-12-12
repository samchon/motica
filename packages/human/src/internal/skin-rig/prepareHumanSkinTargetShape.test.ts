import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { prepareHumanSkinTargetShape } from "./prepareHumanSkinTargetShape";

/**
 * A flat square in the XZ plane facing +Y, its four corners and a fifth
 * vertex apart, two triangles over the square and one on the fifth vertex.
 */
const MESH = {
  positions: [0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 0, 5, 0, 5, 5, 0, 6, 6, 0, 5],
  normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
  indices: [0, 1, 2, 0, 2, 3, 4, 5, 6],
};

describe("prepareHumanSkinTargetShape", (): void => {
  test("lists every corner of a moved triangle, the moved shift and the moved surface's normal delta", (): void => {
    const store = prepareHumanSkinTargetShape(MESH);
    const shift: Float64Array = new Float64Array(MESH.positions.length);
    // Raise corner 2 by 1: triangle (0, 1, 2) tilts toward -X, (0, 2, 3) toward -Z.
    shift[3 * 2 + 1] = 1;
    const target = store(shift, [2]);
    assert.deepEqual(target.indices, [0, 1, 2, 3]);
    assert.deepEqual(target.positions, [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]);
    // Corner 1 lies on (0, 1, 2) only: its normal becomes that face's.
    const r: number = Math.SQRT1_2;
    const normal = (k: number): number[] => target.normals.slice(3 * k, 3 * k + 3);
    const near = (a: readonly number[], b: readonly number[]): boolean =>
      a.every((x: number, i: number): boolean => Math.abs(x - b[i]!) < 1e-12);
    assert.ok(near(normal(1), [-r, r - 1, 0]), `corner 1: ${normal(1)}`);
    assert.ok(near(normal(3), [0, r - 1, -r]), `corner 3: ${normal(3)}`);
    // Reused: the next target starts from the rest surface again.
    shift[3 * 2 + 1] = 0;
    shift[3 * 4 + 1] = 1;
    assert.deepEqual(store(shift, [4]).indices, [4, 5, 6]);
  });

  test("a target the skinning turns shades the posed surface, carried back by the skinning's inverse", (): void => {
    const store = prepareHumanSkinTargetShape(MESH);
    const shift: Float64Array = new Float64Array(MESH.positions.length);
    shift[3 * 2 + 1] = 1;
    // A quarter turn about +X, (x, y, z) -> (x, -z, y), on every vertex: the
    // turned-back normals are the unposed target's.
    const quarter = {
      at: (v: number, out: number[]): void => {
        const y: number = MESH.positions[3 * v + 1]! + shift[3 * v + 1]!;
        const z: number = MESH.positions[3 * v + 2]! + shift[3 * v + 2]!;
        out[0] = MESH.positions[3 * v]! + shift[3 * v]!;
        out[1] = -z;
        out[2] = y;
      },
      back: (_v: number, n: readonly number[], out: number[]): void => {
        out[0] = n[0]!;
        out[1] = n[2]!;
        out[2] = -n[1]!;
      },
    };
    const turned = store(shift, [2], quarter);
    const plain = store(shift, [2]);
    assert.deepEqual(turned.indices, plain.indices);
    assert.deepEqual(turned.positions, plain.positions);
    turned.normals.forEach((x: number, i: number): void =>
      assert.ok(Math.abs(x - plain.normals[i]!) < 1e-12, `normal ${i}`),
    );
    // A shift that undoes the skinning's bend poses a flat surface: no
    // normal delta, whatever the rest-frame shape.
    const flat = store(shift, [2], {
      at: (v: number, out: number[]): void => {
        for (let k: number = 0; k < 3; ++k) out[k] = MESH.positions[3 * v + k]!;
      },
      back: (_v: number, n: readonly number[], out: number[]): void => {
        for (let k: number = 0; k < 3; ++k) out[k] = n[k]!;
      },
    });
    assert.deepEqual(flat.positions, plain.positions);
    flat.normals.forEach((x: number, i: number): void =>
      assert.ok(Math.abs(x) < 1e-12, `normal ${i}`),
    );
  });
});
