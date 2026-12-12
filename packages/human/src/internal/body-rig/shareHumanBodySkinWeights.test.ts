import assert from "node:assert/strict";
import type { AutoMovieSkinJoint } from "@automovie/interface";
import { test } from "vitest";

import { shareHumanBodySkinWeights } from "./shareHumanBodySkinWeights";

/** A fourth influence changing identity must approach zero on both sides of the boundary. */
test("a non-mirrored tie at the fourth slot keeps neighbouring rows continuous", (): void => {
  const palette: AutoMovieSkinJoint[] = ["hips", "spine", "chest", "rightShoulder", "rightUpperArm"];
  const weights: number[] = [1, 0, 0, 0, 1, 0, 0, 0];
  const boneIndices: number[] = new Array<number>(8).fill(0);
  shareHumanBodySkinWeights({
    positions: [-1e-8, 0, 0, 1e-8, 0, 0],
    coincident: Int32Array.of(0, 1),
    palette,
    paletteIndex: new Map(palette.map((name: AutoMovieSkinJoint, i: number): [AutoMovieSkinJoint, number] => [name, i])),
    weights,
    boneIndices,
    share(point: readonly [number, number, number], row: Map<AutoMovieSkinJoint, number>): void {
      row.set("hips", 0.4);
      row.set("spine", 0.25);
      row.set("chest", 0.15);
      row.set("rightShoulder", 0.1 + point[0]);
      row.set("rightUpperArm", 0.1 - point[0]);
    },
  });
  for (const start of [0, 4]) {
    const sum: number = weights.slice(start, start + 4).reduce((a: number, b: number): number => a + b);
    assert.ok(Math.abs(sum - 1) < 1e-12);
    assert.ok(weights[start + 3]! < 1e-6);
  }
});

/** Scores with a tiny but nonzero spread still have a well-defined simplex projection. */
test("nearly equal influences retain their support after rescaling", (): void => {
  const palette: AutoMovieSkinJoint[] = ["hips", "spine", "chest", "neck", "rightShoulder", "rightUpperArm"];
  const weights: number[] = [1, 0, 0, 0];
  const boneIndices: number[] = [1, 0, 0, 0];
  shareHumanBodySkinWeights({
    positions: [0, 0, 0],
    coincident: Int32Array.of(0),
    palette,
    paletteIndex: new Map(palette.map((name: AutoMovieSkinJoint, i: number): [AutoMovieSkinJoint, number] => [name, i])),
    weights,
    boneIndices,
    share(_point: readonly [number, number, number], row: Map<AutoMovieSkinJoint, number>): void {
      for (let i: number = 1; i <= 5; i++)
        row.set(palette[i]!, 0.2 + (3 - i) * 2 ** -36);
    },
  });
  // Dyadic spacing leaves excesses in the exact ratio 4 : 3 : 2 : 1.
  assert.deepEqual(boneIndices, [1, 2, 3, 4]);
  for (let i: number = 0; i < 4; ++i)
    assert.ok(Math.abs(weights[i]! - (4 - i) / 10) < 1e-12);
});
