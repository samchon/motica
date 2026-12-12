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
import assert from "node:assert/strict";
import { Matrix4, type Skeleton, Vector3 } from "three";
import { test } from "vitest";

import type {
  IAutoMovieRenderModelInstance,
  IAutoMovieRenderPreparedModel,
} from "../../scene";
import { prepareSceneModel } from "../scene-assembly/prepareSceneModel";
import { HelperStretchSkeleton } from "./HelperStretchSkeleton";
import type { PosedSkinnedMesh } from "./PosedSkinnedMesh";

const REST: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

const RIG: IAutoMovieSkeleton = {
  id: "arm",
  bones: [
    { bone: "hips", parent: null, rest: REST, constraint: null },
    {
      bone: "leftUpperArm",
      parent: "hips",
      axes: {
        flexion: { x: 0, y: 1, z: 0 },
        abduction: { x: 0, y: 0, z: 1 },
        twist: { x: 1, y: 0, z: 0 },
        twistPlacement: "distal",
      },
      rest: { ...REST, translation: { x: 0, y: 1, z: 0 } },
      constraint: null,
    },
  ],
  helpers: [
    {
      bone: "leftUpperArmBack",
      parent: "leftUpperArm",
      rest: {
        ...REST,
        translation: { x: 0.25, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
      },
      constraint: { flexion: null, abduction: null, twist: null },
    },
    {
      bone: "leftUpperArmTwist1",
      parent: "leftUpperArm",
      rest: REST,
      constraint: { flexion: null, abduction: null, twist: null },
      twistSwing: { source: "leftUpperArm", twist: -0.5, swing: 0 },
    },
  ],
};

const NEUTRAL: IAutoMoviePose = { skeleton: RIG.id, root: null, joints: [] };
const SCALE: IAutoMoviePose = {
  ...NEUTRAL,
  helpers: [{
    bone: "leftUpperArmBack",
    flexion: null,
    abduction: null,
    twist: null,
    scale: { x: 1.5, y: 0.5, z: 1.25 },
  }],
};

interface IFixture {
  drawn: PosedSkinnedMesh;
  pose(pose: IAutoMoviePose): Float64Array;
  dispose(): void;
}

function fixture(method: "linear" | "dual-quaternion"): IFixture {
  const mesh: IAutoMovieMesh = {
    positions: [0.5, 1.25, 0, 0.25, 1, 0.25, 0.5, 1, 0.25],
    indices: [0, 1, 2],
    normals: null,
    uvs: null,
    skin: {
      method,
      joints: ["leftUpperArmTwist1", "leftUpperArmBack"],
      boneIndices: [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
      weights: [1, 0, 0, 0, 1, 0, 0, 0, 0.25, 0.75, 0, 0],
    },
  };
  const model: IAutoMovieModel = {
    id: "arm",
    name: "arm",
    origin: "generated",
    asset: null,
    parts: [{
      id: "skin",
      name: "skin",
      geometry: { type: "mesh", mesh },
      material: null,
      attachedBone: null,
      transform: null,
    }],
    skeleton: RIG,
    body: null,
    materials: [],
  };
  const prepared: IAutoMovieRenderPreparedModel = prepareSceneModel(model);
  const instance: IAutoMovieRenderModelInstance = prepared.instantiate();
  const drawn: PosedSkinnedMesh = instance.model.parts.get("skin") as PosedSkinnedMesh;
  const resolve: ReturnType<typeof AutoMovieEngineKinematics.prepareResolvePose> = AutoMovieEngineKinematics.prepareResolvePose(RIG);
  const skin: ReturnType<typeof AutoMovieEngineSkinning.prepareSkinMeshInto> = AutoMovieEngineSkinning.prepareSkinMeshInto(
    mesh, resolve(NEUTRAL), RIG.helpers, AutoMovieEngineKinematics.skeletonJointAxes(RIG),
  );
  const positions: Float64Array = new Float64Array(mesh.positions.length);
  return {
    drawn,
    pose(pose: IAutoMoviePose): Float64Array {
      instance.applyPose(pose);
      instance.model.object.updateMatrixWorld(true);
      return skin(resolve({ ...pose, root: null }), positions, undefined, pose.helpers);
    },
    dispose(): void {
      instance.dispose();
      prepared.dispose();
    },
  };
}

for (const method of ["linear", "dual-quaternion"] as const)
  for (const action of ["placement", "twist"] as const)
    test(`${method} keeps stretched vertices in mesh space through ${action} and release`, (): void => {
      const sample: IFixture = fixture(method);
      const posed: IAutoMoviePose = action === "placement"
        ? {
            ...SCALE,
            root: {
              translation: { x: 1, y: 2, z: -1 },
              rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
              scale: REST.scale,
            },
          }
        : { ...SCALE, joints: [{ bone: "leftUpperArm", flexion: 30, abduction: 0, twist: 60 }] };
      try {
        for (const pose of [SCALE, posed, NEUTRAL, posed]) {
          const cpu: Float64Array = sample.pose(pose);
          for (let i: number = 0; i < 3; ++i) {
            const expected: Vector3 = new Vector3().fromArray(cpu, 3 * i);
            const position: Vector3 = new Vector3().fromBufferAttribute(
              sample.drawn.geometry.getAttribute("position"), i,
            );
            for (const actual of [
              sample.drawn.getVertexPosition(i, new Vector3()),
              sample.drawn.applyBoneTransform(i, position),
            ])
              assert.ok(actual.distanceTo(expected) <= 1e-6,
                `vertex ${i}: ${actual.toArray()} instead of ${expected.toArray()}`);
          }
        }
      } finally {
        sample.dispose();
      }
    });

test("the texture stretches about the rotated helper pivot and clears its flag at rest", (): void => {
  const sample: IFixture = fixture("dual-quaternion");
  try {
    const skeleton: Skeleton = sample.drawn.skeleton;
    assert.ok(skeleton instanceof HelperStretchSkeleton);
    skeleton.computeBoneTexture();
    const matrices: Float32Array = skeleton.boneMatrices!;
    assert.equal(skeleton.boneTexture!.image.data, matrices);
    for (const pose of [SCALE, NEUTRAL, SCALE]) {
      sample.pose(pose);
      skeleton.update();
      const offset: number = matrices[16 + 3]!;
      assert.equal(matrices[3], 0);
      assert.equal(offset, pose === NEUTRAL ? 0 : skeleton.bones.length);
      if (offset === 0) continue;
      const stretch: Matrix4 = new Matrix4().fromArray(matrices, (1 + offset) * 16);
      // Rest X points along +Y. The scale halves X and grows Y by half
      // about (0.25, 1, 0). Shader matrices are float32.
      const vertex: Vector3 = new Vector3(0.5, 1.25, 0).applyMatrix4(stretch);
      assert.ok(vertex.distanceTo(new Vector3(0.375, 1.375, 0)) <= 1e-6);
    }
  } finally {
    sample.dispose();
  }
});
