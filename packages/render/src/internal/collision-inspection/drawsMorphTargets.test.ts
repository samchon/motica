import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import {
  AutoMovieRenderInspectionGeometry,
  AutoMovieRenderSceneLayout,
  type IAutoMovieRenderModelObject,
} from "../../index";
import { createMorphRegionTubeModel } from "../test/render/createMorphRegionTubeModel";
import { createSkinnedTubeModel } from "../test/render/createSkinnedTubeModel";
import { drawsMorphTargets } from "./drawsMorphTargets";

describe("drawsMorphTargets", (): void => {
  /**
   * A skinned part split into morph region pieces is one collision part that
   * draws morph targets, as the unsplit part was.
   *
   * Scenarios:
   *
   * 1. The tube with two disjoint target regions draws morph targets though
   *    its own mesh holds only the static piece; the tube without targets
   *    draws none.
   * 2. Collecting the placed tube gives one part, under the part's path, with
   *    no geometry and the reason `morph-targets`; its region pieces are no
   *    parts of their own.
   */
  test("reads a part's morph region pieces as the part", (): void => {
    const split: IAutoMovieRenderModelObject = AutoMovieRenderSceneLayout.buildModel(
      createMorphRegionTubeModel(),
    );
    const part = split.parts.get("tube") as THREE.Mesh;
    assert.equal(part.geometry.morphAttributes.position, undefined);
    assert.equal(drawsMorphTargets(part), true);
    const plain: IAutoMovieRenderModelObject = AutoMovieRenderSceneLayout.buildModel(
      createSkinnedTubeModel("dual-quaternion"),
    );
    assert.equal(drawsMorphTargets(plain.parts.get("tube") as THREE.Mesh), false);

    const scene: THREE.Scene = new THREE.Scene();
    scene.add(split.object);
    scene.updateMatrixWorld(true);
    const collected: AutoMovieRenderInspectionGeometry.IResult =
      AutoMovieRenderInspectionGeometry.collectCollisionParts(
        { root: scene },
        { posedVertices: Number.MAX_SAFE_INTEGER },
      );
    assert.deepEqual(
      collected.parts.map((collision) => [collision.id, collision.geometry]),
      [["tube/tube", null]],
    );
    assert.equal(collected.reasons.get("tube/tube"), "morph-targets");
  });
});
