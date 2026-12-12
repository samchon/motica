import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { Vector3 } from "three";
import {
  AutoMovieEngineKinematics,
  AutoMovieEngineSkinning,
} from "@automovie/engine";
import type {
  IAutoMovieMesh,
  IAutoMovieModel,
  IAutoMoviePose,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
} from "@automovie/interface";

import { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";
import { createMorphRegionTubeModel } from "../test/render/createMorphRegionTubeModel";
import { isMorphRegionMesh } from "./isMorphRegionMesh";
import { prepareSceneModel } from "./prepareSceneModel";

const IDENTITY: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

function fixtureModel(): { model: IAutoMovieModel; skeleton: IAutoMovieSkeleton; mesh: IAutoMovieMesh } {
  const skeleton: IAutoMovieSkeleton = {
    id: "shared-rig",
    bones: [
      { bone: "hips", parent: null, constraint: null, rest: IDENTITY },
      {
        bone: "leftUpperArm",
        parent: "hips",
        constraint: null,
        rest: { ...IDENTITY, translation: { x: 0, y: 1, z: 0.2 } },
      },
    ],
  };
  const mesh: IAutoMovieMesh = {
    positions: [0.1, 1.0, 0.2, 0.1, 0.8, 0.2, 0.0, 0.9, 0.3],
    normals: null,
    uvs: null,
    indices: [0, 1, 2],
    skin: {
      joints: ["leftUpperArm", "leftUpperArmTwist"],
      rollHelpers: [
        {
          name: "leftUpperArmTwist",
          parent: "leftUpperArm",
          source: "leftUpperArm",
          rest: IDENTITY,
          rollAxis: "y",
          weight: -0.5,
        },
      ],
      boneIndices: [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0],
      weights: [1, 0, 0, 0, 1, 0, 0, 0, 0.5, 0.5, 0, 0],
      method: "dual-quaternion",
    },
  };
  const model: IAutoMovieModel = {
    id: "shared-actor",
    name: "shared-actor",
    origin: "generated",
    asset: null,
    parts: [
      {
        id: "body",
        name: "body",
        geometry: { type: "mesh", mesh },
        material: null,
        attachedBone: null,
        transform: null,
      },
    ],
    skeleton,
    body: null,
    materials: [],
  };
  return { model, skeleton, mesh };
}

describe("prepareSceneModel multi-instance sharing and lifecycle (#3183)", (): void => {
  test("shares immutable geometry and material across instances while isolating skeletons and poses", (): void => {
    const { model, skeleton, mesh } = fixtureModel();
    const template = prepareSceneModel(model);
    const a = template.instantiate();
    const b = template.instantiate();
    assert.equal(template.liveInstanceCount, 2);

    const meshA = a.model.parts.get("body") as PosedSkinnedMesh;
    const meshB = b.model.parts.get("body") as PosedSkinnedMesh;
    // Immutable geometry and material are identical by reference; skeletons are distinct.
    assert.strictEqual(meshA.geometry, meshB.geometry);
    assert.strictEqual(meshA.material, meshB.material);
    assert.notStrictEqual(meshA.skeleton, meshB.skeleton);

    const poseA: IAutoMoviePose = {
      skeleton: skeleton.id,
      root: null,
      joints: [{ bone: "leftUpperArm", flexion: 45, abduction: 30, twist: 60 }],
    };
    const poseB: IAutoMoviePose = {
      skeleton: skeleton.id,
      root: null,
      joints: [{ bone: "leftUpperArm", flexion: -20, abduction: 90, twist: -40 }],
    };
    a.applyPose(poseA);
    b.applyPose(poseB);
    a.model.object.updateMatrixWorld(true);
    b.model.object.updateMatrixWorld(true);

    // Verify CPU/GPU parity on both independent instances simultaneously.
    const resolve = AutoMovieEngineKinematics.prepareResolvePose(skeleton);
    const rest = resolve({ skeleton: skeleton.id, root: null, joints: [] });
    const skinInto = AutoMovieEngineSkinning.prepareSkinMeshInto(mesh, rest);
    const outA = new Float64Array(mesh.positions.length);
    const outB = new Float64Array(mesh.positions.length);
    skinInto(resolve(poseA), outA);
    skinInto(resolve(poseB), outB);

    const ptA = new Vector3();
    const ptB = new Vector3();
    for (let v = 0; v < 3; ++v) {
      meshA.getVertexPosition(v, ptA);
      meshB.getVertexPosition(v, ptB);
      assert.ok(Math.hypot(ptA.x - outA[v * 3]!, ptA.y - outA[v * 3 + 1]!, ptA.z - outA[v * 3 + 2]!) < 1e-5);
      assert.ok(Math.hypot(ptB.x - outB[v * 3]!, ptB.y - outB[v * 3 + 1]!, ptB.z - outB[v * 3 + 2]!) < 1e-5);
      assert.ok(ptA.distanceTo(ptB) > 0.05);
    }

    // Disposing template while instances live is refused unless forced.
    assert.throws(() => template.dispose(), /remain live/);

    // Disposing A does not disturb B.
    a.dispose();
    assert.equal(a.disposed, true);
    assert.equal(template.liveInstanceCount, 1);
    assert.throws(() => a.applyPose(poseA), /disposed/);
    meshB.getVertexPosition(0, ptB);
    assert.ok(Math.hypot(ptB.x - outB[0]!, ptB.y - outB[1]!, ptB.z - outB[2]!) < 1e-5);

    b.dispose();
    assert.equal(template.liveInstanceCount, 0);
    template.dispose();
    assert.equal(template.disposed, true);
    assert.throws(() => template.instantiate(), /disposed/);
  });

  test("shares each morph region's geometry across instances, bound to each instance's skeleton", (): void => {
    const model: IAutoMovieModel = createMorphRegionTubeModel();
    const template = prepareSceneModel(model);
    const pieces = (instance: ReturnType<typeof template.instantiate>): PosedSkinnedMesh[] => {
      const part = instance.model.parts.get("tube") as PosedSkinnedMesh;
      return [part, ...part.children.filter(isMorphRegionMesh)];
    };
    const a = template.instantiate();
    const b = template.instantiate();
    const [first, second] = [pieces(a), pieces(b)];
    assert.deepEqual(
      first.map((piece: PosedSkinnedMesh): string[] => Object.keys(piece.morphTargetDictionary ?? {})),
      [[], ["lower"], ["upper"]],
    );
    first.forEach((piece: PosedSkinnedMesh, k: number): void => {
      assert.strictEqual(piece.geometry, second[k]!.geometry);
      assert.notStrictEqual(piece, second[k]);
      assert.strictEqual(piece.skeleton, first[0]!.skeleton);
      assert.strictEqual(second[k]!.skeleton, second[0]!.skeleton);
      assert.equal(piece.userData.automovieDualQuaternionSkinning, true);
    });
    assert.notStrictEqual(first[0]!.skeleton, second[0]!.skeleton);

    const pose: IAutoMoviePose = {
      skeleton: "tube-rig",
      root: null,
      joints: [{ bone: "spine", flexion: 30, abduction: null, twist: null }],
    };
    a.applyPose(pose);
    assert.deepEqual(
      [first, second].map((meshes: PosedSkinnedMesh[]): number[] =>
        meshes.slice(1).map((piece: PosedSkinnedMesh): number => piece.morphTargetInfluences![0]!),
      ),
      [
        [0.5, 1 / 3],
        [0, 0],
      ],
    );
    a.dispose();
    b.dispose();
    template.dispose();
  });
});
