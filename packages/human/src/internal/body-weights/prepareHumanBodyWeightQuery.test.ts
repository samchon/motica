import assert from "node:assert/strict";
import type { AutoMovieSkinJoint, AutoMovieVector3Tuple } from "@automovie/interface";
import { test } from "vitest";

import type { IHumanBodyWeightSource } from "./IHumanBodyWeightSource";
import { prepareHumanBodyWeightQuery } from "./prepareHumanBodyWeightQuery";

/** Two nearby sheets have disjoint bone rows. A change of nearest sheet must not tear the skin. */
test("a trusted sample varies continuously across the bisector of two registered sheets", (): void => {
  function pack(input: Float32Array | Uint8Array | Uint16Array | Uint32Array): string {
    return Buffer.from(input.buffer, input.byteOffset, input.byteLength).toString("base64");
  }
  const source: IHumanBodyWeightSource = {
    palette: ["hips", "spine", "chest", "neck"],
    landmarks: {
      hips: [0, 0, 0], spine: [1, 0, 0], chest: [0, 1, 0], neck: [0, 0, 1],
    },
    positions: pack(Float32Array.of(
      0, 0, -0.01, 1, 0, -0.01, 1, 1, -0.01, 0, 1, -0.01,
      0, 0, 0.01, 1, 0, 0.01, 1, 1, 0.01, 0, 1, 0.01,
    )),
    indices: pack(Uint16Array.of(0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7)),
    starts: pack(Uint32Array.of(0, 1, 2, 3, 4, 5, 6, 7, 8)),
    slots: pack(Uint8Array.of(0, 0, 0, 0, 1, 1, 1, 1)),
    weights: pack(new Float32Array(8).fill(1)),
  };
  const target: Map<AutoMovieSkinJoint, AutoMovieVector3Tuple> = new Map();
  for (const joint of source.palette) target.set(joint, source.landmarks[joint]!);
  const query: ReturnType<typeof prepareHumanBodyWeightQuery> =
    prepareHumanBodyWeightQuery(source, target, Math.SQRT2);
  const row: Map<AutoMovieSkinJoint, number> = new Map();
  for (const z of [-1e-8, 0, 1e-8]) {
    assert.ok(query([0.25, 0.4, z], [0, 0, 1], row));
    // Both sides converge to equal shares by reflection. A movement of
    // 10 nm over the 20 mm gap must resolve below one part per million.
    for (const bone of ["hips", "spine"] as const)
      assert.ok(Math.abs((row.get(bone) ?? 0) - 0.5) < 1e-6);
  }
  assert.equal(query([0.25, 0.4, 0], [0, 0, -1], row), false);
  assert.equal(query([0.25, 0.4, 1], [0, 0, 1], row), false);
});
