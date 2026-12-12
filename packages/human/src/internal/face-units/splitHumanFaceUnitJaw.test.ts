import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieSkinJoint } from "@automovie/interface";

import type { IHumanFaceUnitsRegion } from "./IHumanFaceUnitsRegion";
import { splitHumanFaceUnitJaw } from "./splitHumanFaceUnitJaw";

/**
 * Three HM08 vertices whose head subtree weighs 1 and whose jaw weighs 0, 0.5
 * and 1, each its own subdivided vertex; skin vertex 0 samples the first, skin
 * vertex 1 the second and third alike, skin vertex 2 nothing, and skin vertex
 * 3 is vertex 1's seam copy.
 */
const REGION = {
  units: {
    head: Float32Array.of(1, 1, 1),
    jaw: Float32Array.of(0, 0.5, 1),
  },
  subdivision: {
    vertexCount: 3,
    stencilStarts: Int32Array.of(0, 1, 2, 3),
    stencilSources: Int32Array.of(0, 1, 2),
    stencilWeights: Float64Array.of(1, 1, 1),
  },
  binding: {
    vertices: Int32Array.of(0, 1, 2),
    starts: Int32Array.of(0, 1, 3, 3),
    sources: Int32Array.of(0, 1, 2),
    weights: Float64Array.of(1, 0.5, 0.5),
  },
} as unknown as IHumanFaceUnitsRegion;

const PALETTE: AutoMovieSkinJoint[] = ["neck", "head", "jaw"];

/** Each joint's weight at a vertex. */
const weightsAt = (
  boneIndices: readonly number[],
  weights: readonly number[],
  v: number,
): Record<string, number> => {
  const out: Record<string, number> = {};
  for (let k: number = 0; k < 4; ++k) {
    const w: number = weights[4 * v + k]!;
    if (w <= 0) continue;
    const joint: string = PALETTE[boneIndices[4 * v + k]!]!;
    out[joint] = Math.round(((out[joint] ?? 0) + w) * 1e12) / 1e12;
  }
  return out;
};

describe("splitHumanFaceUnitJaw", (): void => {
  test("divides each bound vertex's head and jaw weight by HM08's jaw share, keeping its other joints", (): void => {
    const boneIndices: number[] = [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    const weights: number[] = [1, 0, 0, 0, 0.2, 0.8, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    splitHumanFaceUnitJaw(
      REGION,
      PALETTE,
      Int32Array.of(0, 1, 2, 1),
      boneIndices,
      weights,
    );
    assert.deepEqual(weightsAt(boneIndices, weights, 0), { head: 1 });
    assert.deepEqual(weightsAt(boneIndices, weights, 1), {
      neck: 0.2,
      head: 0.2,
      jaw: 0.6,
    });
    // An unbound vertex keeps the head; a seam copy takes its bound copy's.
    assert.deepEqual(weightsAt(boneIndices, weights, 2), { head: 1 });
    assert.deepEqual(
      weightsAt(boneIndices, weights, 3),
      weightsAt(boneIndices, weights, 1),
    );
  });
});
