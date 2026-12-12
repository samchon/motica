import type { AutoMovieEngineImplicitSkinning } from "@automovie/engine";
import type {
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanPreparedSkinMouthPart,
  IAutoMovieHumanSkinInstance,
  IAutoMovieMesh,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { createHumanSkinTubeFace } from "../test/skin-rig/createHumanSkinTubeFace";
import { createHumanSkinTubeFrames } from "../test/skin-rig/createHumanSkinTubeFrames";
import { createHumanSkinTubeMesh } from "../test/skin-rig/createHumanSkinTubeMesh";
import { createHumanSkinInstance } from "./createHumanSkinInstance";
import { prepareHumanSkin } from "./prepareHumanSkin";

/**
 * @evidence contracts/development/common.md#meaningful-documentation The test distinguishes per-part reads from the first request for the posed body in each revision.
 * @evidence contracts/development/testing.md#behavioral-verification Count body projection requests across independent readers of two pose revisions.
 * @evidence contracts/development/testing.md#independent-expectations The lower teeth ride the jaw. Neither they nor the joint and weight readers consume the projected body. Only the first body read in each revision needs a solve.
 */
test("reading a mouth part does not project the whole body", (): void => {
  const prepared: IAutoMovieHumanPreparedSkin = prepareHumanSkin(
    createHumanSkinTubeMesh(), createHumanSkinTubeFrames(), {
      ...createHumanSkinTubeFace(),
      mouthPieces: [{
        name: "mouth.teeth.lower", indices: [0, 1, 2],
        positions: [0.08, 1.5, 0, 0.09, 1.5, 0, 0.08, 1.51, 0],
      }],
    },
  );
  const empty: AutoMovieEngineImplicitSkinning.IDisplacement = {
    regions: 0, vertices: new Int32Array(), positions: new Float64Array(), shifts: new Float64Array(),
  };
  let calls: number = 0;
  let workspaces: number = 0;
  const instance: IAutoMovieHumanSkinInstance = createHumanSkinInstance(prepared, {
    instantiate(): AutoMovieEngineImplicitSkinning.IProjectMeshContact {
      ++workspaces;
      return (): AutoMovieEngineImplicitSkinning.IDisplacement => {
        ++calls;
        return empty;
      };
    },
  });
  try {
    for (const weight of [0, 1]) {
      assert.ok(instance.patch({ expressionWeights: { jawOpen: weight } }).success);
      instance.partPositions("mouth.teeth.lower");
      instance.resolvedBones();
      instance.morphWeights();
      assert.equal(calls, weight);
      assert.equal(workspaces, weight);
      assert.equal(instance.positions(), instance.positions());
      assert.equal(calls, weight + 1);
      assert.equal(workspaces, 1);
    }
  } finally {
    instance.dispose();
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation Reading the globe leaves the teeth untouched. Reading the teeth binds them once across jaw poses.
 * @evidence contracts/development/testing.md#behavioral-verification Observe reads of two meshes through the prepared shape, including repeated queries and a pose update.
 * @evidence contracts/development/testing.md#independent-expectations Resolving bones and placing a globe do not use the lower teeth. The unposed lower teeth lie at the input points and retain their own buffer after jaw motion.
 */
test("binds each independent part only when first read", (): void => {
  const positions: number[] = [0.08, 1.5, 0, 0.09, 1.5, 0, 0.08, 1.51, 0];
  const prepared: IAutoMovieHumanPreparedSkin = prepareHumanSkin(
    createHumanSkinTubeMesh(), createHumanSkinTubeFrames(), {
      ...createHumanSkinTubeFace(),
      contact: false,
      eyePieces: [{
        name: "eye.globe", indices: [0, 1, 2],
        positions: [0.08, 1.58, 0.032, 0.09, 1.58, 0.032, 0.08, 1.59, 0.032],
      }],
      mouthPieces: [{ name: "mouth.teeth.lower", indices: [0, 1, 2], positions }],
    },
  );
  let reads: number = 0;
  const teeth: IAutoMovieHumanPreparedSkinMouthPart = prepared.mouthMeshes[0]!;
  const instance: IAutoMovieHumanSkinInstance = createHumanSkinInstance({
    ...prepared,
    mouthMeshes: [{
      ...teeth,
      get mesh(): IAutoMovieMesh {
        ++reads;
        return teeth.mesh;
      },
    }],
  }, undefined);
  try {
    instance.resolvedBones();
    instance.partPositions("eye.globe");
    assert.throws((): void => { instance.partPositions("missing"); }, /no eye or mouth part/);
    assert.equal(reads, 0);
    const rest: Float64Array = instance.partPositions(teeth.name);
    const first: number = reads;
    assert.ok(first > 0);
    for (let i: number = 0; i < positions.length; ++i)
      assert.ok(Math.abs(rest[i]! - positions[i]!) < 1e-12);
    assert.ok(instance.patch({ expressionWeights: { jawOpen: 1 } }).success);
    assert.equal(instance.partPositions(teeth.name), rest);
    assert.notEqual(rest[1], positions[1]);
    assert.equal(reads, first);
  } finally {
    instance.dispose();
  }
});
