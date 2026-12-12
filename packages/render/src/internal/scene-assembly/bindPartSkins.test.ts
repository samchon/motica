import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { throwsError, vclose } from "@automovie/config";
import type {
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";
import * as THREE from "three";

import {
  AutoMovieRenderPreparedModel,
  AutoMovieRenderSceneLayout,
  AutoMovieRenderThreeKind,
  type AutoMovieRenderSkinnedMesh,
  type IAutoMovieRenderModelInstance,
  type IAutoMovieRenderModelObject,
  type IAutoMovieRenderPreparedModel,
} from "../../index";
import { createPartSkinnedTubeModel } from "../test/render/createPartSkinnedTubeModel";

/** The tube's first vertex: bottom ring, bound wholly to `lower`. */
const BOTTOM: number = 0;

/** The top ring's first vertex, at y = 2 and bound wholly to `upper`. */
const TOP: number = 16 * 16;

/** Where `BOTTOM` rests and stays. */
const BOTTOM_REST: IAutoMovieVector3 = { x: 0.2, y: 0, z: 0 };

/** Where `TOP` rests. */
const TOP_REST: IAutoMovieVector3 = { x: 0.2, y: 2, z: 0 };

/** `TOP_REST` once `upper` turns a quarter about +Z about its origin, y = 1. */
const TOP_TURNED: IAutoMovieVector3 = { x: -1, y: 1.2, z: 0 };

/** The fixture's part-skinned tube of a built model. */
function tubeOf(
  built: IAutoMovieRenderModelObject,
  id: string = "tube",
): AutoMovieRenderSkinnedMesh {
  const tube: THREE.Object3D | undefined = built.parts.get(id);
  assert(
    tube !== undefined && AutoMovieRenderThreeKind.isAutoMovieSkinnedMesh(tube),
  );
  return tube;
}

/** A vertex's posed position in its mesh's frame. */
function vertex(
  mesh: AutoMovieRenderSkinnedMesh,
  index: number,
): THREE.Vector3 {
  return mesh.getVertexPosition(index, new THREE.Vector3());
}

/** Pose the fixture by turning its `upper` part a quarter about +Z. */
function turnUpper(model: IAutoMovieModel): IAutoMovieModel {
  const upper: IAutoMovieModelPart | undefined = model.parts.find(
    (part: IAutoMovieModelPart): boolean => part.id === "upper",
  );
  assert(upper !== undefined && upper.transform !== null);
  upper.transform.rotation = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
  return model;
}

describe("part skins", (): void => {
  /**
   * A part skin deforms over its model's own parts, however a writer moves
   * them.
   *
   * Scenarios:
   *
   * 1. Each joint part carries one stand-in bone named by its id, and a
   *    skeleton-less model drives no humanoid bone.
   * 2. A model placed after its build still draws at rest in the mesh's frame.
   * 3. Turning a joint part as a plain object re-poses the skin on the next
   *    world update, with no explicit invalidation: the culling sphere clears,
   *    the warmed vertex read moves, the other joint's vertex stays, and the
   *    box reaches the turned ring.
   */
  test("draws at rest and follows a moved joint part on the next world update", (): void => {
    const built: IAutoMovieRenderModelObject =
      AutoMovieRenderSceneLayout.buildModel(createPartSkinnedTubeModel());
    const tube: AutoMovieRenderSkinnedMesh = tubeOf(built);
    const lower: THREE.Object3D = built.parts.get("lower")!;
    const upper: THREE.Object3D = built.parts.get("upper")!;

    // 1. one stand-in per joint part, named by its id
    assert.deepEqual(
      tube.skeleton.bones.map((bone: THREE.Bone): string => bone.name),
      ["lower", "upper"],
    );
    assert.equal(lower.children.length, 1);
    assert.equal(lower.children[0], tube.skeleton.bones[0]);
    assert.equal(upper.children.length, 1);
    assert.equal(upper.children[0], tube.skeleton.bones[1]);
    assert.equal(built.bones.size, 0);

    // 2. placed after the build, still at rest in its own frame
    const stage: THREE.Group = new THREE.Group();
    stage.position.set(3, 0, -2);
    stage.rotation.y = 1;
    stage.add(built.object);
    stage.updateMatrixWorld(true);
    assert(vclose(vertex(tube, BOTTOM), BOTTOM_REST));
    assert(vclose(vertex(tube, TOP), TOP_REST));

    // 3. a plain transform write re-poses on the next world update
    tube.computeBoundingSphere();
    assert.notEqual(tube.boundingSphere, null);
    upper.quaternion.set(0, 0, Math.SQRT1_2, Math.SQRT1_2);
    stage.updateMatrixWorld(true);
    assert.equal(tube.boundingSphere, null);
    assert(vclose(vertex(tube, TOP), TOP_TURNED));
    assert(vclose(vertex(tube, BOTTOM), BOTTOM_REST));
    tube.computeBoundingBox();
    assert(tube.boundingBox.min.x <= -1);
    assert(tube.boundingBox.min.x > -1 - 1e-4);
  });

  /**
   * A model built posed binds to its stored rest binds, not to the placement
   * its parts were built at.
   *
   * Scenarios:
   *
   * 1. Built with `upper` turned, the top ring draws turned and the bottom ring
   *    at rest.
   * 2. Returning `upper` to its bind returns the top ring to rest.
   */
  test("binds a model built posed to its stored binds", (): void => {
    const built: IAutoMovieRenderModelObject =
      AutoMovieRenderSceneLayout.buildModel(
        turnUpper(createPartSkinnedTubeModel()),
      );
    const tube: AutoMovieRenderSkinnedMesh = tubeOf(built);

    // 1. drawn in the pose it was built at
    assert(vclose(vertex(tube, TOP), TOP_TURNED));
    assert(vclose(vertex(tube, BOTTOM), BOTTOM_REST));

    // 2. back at its bind, back at rest
    built.parts.get("upper")!.quaternion.identity();
    built.object.updateMatrixWorld(true);
    assert(vclose(vertex(tube, TOP), TOP_REST));
  });

  /**
   * Part skins over the same joints and binds share a skeleton, and a
   * dual-quaternion one casts a deformed shadow of its own.
   *
   * Scenarios:
   *
   * 1. Two meshes over the same joints and binds share one skeleton, and each
   *    joint part still carries one stand-in.
   * 2. Each dual-quaternion mesh blends by dual quaternions, owns its depth and
   *    distance materials, and is flagged for guide passes.
   * 3. A vertex wholly bound to one joint follows it rigidly.
   */
  test("shares a skeleton between part skins and patches a dual-quaternion one's shadows", (): void => {
    const model: IAutoMovieModel = turnUpper(
      createPartSkinnedTubeModel("dual-quaternion"),
    );
    model.parts.push({ ...model.parts[0]!, id: "sleeve" });
    const built: IAutoMovieRenderModelObject =
      AutoMovieRenderSceneLayout.buildModel(model);
    const tube: AutoMovieRenderSkinnedMesh = tubeOf(built);
    const sleeve: AutoMovieRenderSkinnedMesh = tubeOf(built, "sleeve");

    // 1. one skeleton, one stand-in per joint part
    assert.equal(sleeve.skeleton, tube.skeleton);
    assert.equal(built.parts.get("upper")!.children.length, 1);

    // 2. dual quaternion blend and shadow materials of its own
    for (const mesh of [tube, sleeve]) {
      assert.equal(mesh.method, "dual-quaternion");
      assert.notEqual(mesh.customDepthMaterial, undefined);
      assert.notEqual(mesh.customDistanceMaterial, undefined);
      assert.equal(mesh.userData.automovieDualQuaternionSkinning, true);
    }
    assert.notEqual(sleeve.customDepthMaterial, tube.customDepthMaterial);

    // 3. a wholly bound vertex follows its joint rigidly
    assert(vclose(vertex(tube, TOP), TOP_TURNED));
    assert(vclose(vertex(sleeve, BOTTOM), BOTTOM_REST));
  });

  /**
   * A part skin naming a part the model lacks throws in both builders.
   *
   * Scenarios:
   *
   * 1. `buildModel` throws naming the skinned part and the missing joint.
   * 2. A prepared model's `instantiate` throws the same and leaves no live
   *    instance.
   */
  test("refuses a part skin naming a missing joint part", (): void => {
    const model: IAutoMovieModel = createPartSkinnedTubeModel();
    const missing: IAutoMovieModel = {
      ...model,
      parts: model.parts.filter(
        (part: IAutoMovieModelPart): boolean => part.id !== "upper",
      ),
    };

    // 1. built
    assert.ok(
      throwsError(
        (): IAutoMovieRenderModelObject =>
          AutoMovieRenderSceneLayout.buildModel(missing),
        ['part "tube"', 'missing part "upper"'],
      ),
    );

    // 2. prepared
    const prepared: IAutoMovieRenderPreparedModel =
      AutoMovieRenderPreparedModel.prepare(missing);
    try {
      assert.ok(
        throwsError(
          (): IAutoMovieRenderModelInstance => prepared.instantiate(),
          ['part "tube"', 'missing part "upper"'],
        ),
      );
      assert.equal(prepared.liveInstanceCount, 0);
    } finally {
      prepared.dispose(true);
    }
  });

  /**
   * Prepared instances bind their own part skins over shared geometry.
   *
   * Scenarios:
   *
   * 1. Two instances of a posed model share the tube's geometry, own separate
   *    skeletons and both draw the pose.
   * 2. Moving one instance's joint part leaves the other's skin where it was.
   */
  test("instantiates prepared part skins independently", (): void => {
    const prepared: IAutoMovieRenderPreparedModel =
      AutoMovieRenderPreparedModel.prepare(
        turnUpper(createPartSkinnedTubeModel()),
      );
    try {
      const a: IAutoMovieRenderModelInstance = prepared.instantiate();
      const b: IAutoMovieRenderModelInstance = prepared.instantiate();
      const tubeA: AutoMovieRenderSkinnedMesh = tubeOf(a.model);
      const tubeB: AutoMovieRenderSkinnedMesh = tubeOf(b.model);

      // 1. shared geometry, separate skeletons, both posed
      assert.equal(tubeA.geometry, tubeB.geometry);
      assert.notEqual(tubeA.skeleton, tubeB.skeleton);
      assert(vclose(vertex(tubeA, TOP), TOP_TURNED));
      assert(vclose(vertex(tubeB, TOP), TOP_TURNED));

      // 2. one instance's write stays in that instance
      a.model.parts.get("upper")!.quaternion.identity();
      a.model.object.updateMatrixWorld(true);
      b.model.object.updateMatrixWorld(true);
      assert(vclose(vertex(tubeA, TOP), TOP_REST));
      assert(vclose(vertex(tubeB, TOP), TOP_TURNED));
    } finally {
      prepared.dispose(true);
    }
  });
});
