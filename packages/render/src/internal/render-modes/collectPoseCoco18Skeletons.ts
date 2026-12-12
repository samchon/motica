import type { AutoMovieHumanoidBone } from "@automovie/interface";
import * as THREE from "three";

import { readPartSkin } from "../skeletal-pose/readPartSkin";
import { isMesh } from "../three-kinds/isMesh";
import { isSkinnedMesh } from "../three-kinds/isSkinnedMesh";
import { HUMANOID_JOINT_SOURCES } from "./HUMANOID_JOINT_SOURCES";
import type { HumanoidJointSource } from "./HumanoidJointSource";
import type { IPoseFigure } from "./IPoseFigure";
import { isNonMeshRenderable } from "./isNonMeshRenderable";
import { readPoseHandedness } from "./readPoseHandedness";

/** The humanoid bones `derivePoseCoco18Pose` reads, in lookup order. */
const NEEDED: readonly AutoMovieHumanoidBone[] = [
  "head",
  "leftEye",
  "rightEye",
  "leftUpperArm",
  "leftLowerArm",
  "leftHand",
  "rightUpperArm",
  "rightLowerArm",
  "rightHand",
  "leftUpperLeg",
  "leftLowerLeg",
  "leftFoot",
  "rightUpperLeg",
  "rightLowerLeg",
  "rightFoot",
  "leftThumbMetacarpal",
  "leftThumbProximal",
  "leftThumbDistal",
  "leftIndexProximal",
  "leftIndexIntermediate",
  "leftIndexDistal",
  "leftMiddleProximal",
  "leftMiddleIntermediate",
  "leftMiddleDistal",
  "leftRingProximal",
  "leftRingIntermediate",
  "leftRingDistal",
  "leftLittleProximal",
  "leftLittleIntermediate",
  "leftLittleDistal",
  "rightThumbMetacarpal",
  "rightThumbProximal",
  "rightThumbDistal",
  "rightIndexProximal",
  "rightIndexIntermediate",
  "rightIndexDistal",
  "rightMiddleProximal",
  "rightMiddleIntermediate",
  "rightMiddleDistal",
  "rightRingProximal",
  "rightRingIntermediate",
  "rightRingDistal",
  "rightLittleProximal",
  "rightLittleIntermediate",
  "rightLittleDistal",
];
const NEEDED_SET: ReadonlySet<string> = new Set<string>(NEEDED);

/**
 * The posed figures of a scene, in scene order: skinned skeletons,
 * deduplicated across the meshes sharing them, and the figures
 * `HUMANOID_JOINT_SOURCES` registers (polygon drawings, instanced polygon
 * actors). Each holds its needed bones' world positions keyed by humanoid name
 * and the handedness of the placement they were read through; a skeleton's is
 * its head bone's world matrix's, else its first needed bone's. A figure under
 * a hidden group is not drawn; the pass hides every renderable itself, so a
 * renderable's own flag no longer tells whether the production shows it and
 * is not read. A part skin's bones are named by its model's part ids, which
 * may spell a humanoid bone without being one, so it holds no figure.
 * `updateMatrixWorld` must already have run, as it has at every point a host
 * draws.
 */
export function collectPoseCoco18Skeletons(scene: THREE.Scene): IPoseFigure[] {
  const collected: IPoseFigure[] = [];
  const skeletons: Set<THREE.Skeleton> = new Set<THREE.Skeleton>();
  visit(scene);
  return collected;

  function visit(object: THREE.Object3D): void {
    if (!object.visible && !isMesh(object) && !isNonMeshRenderable(object))
      return;
    const source: HumanoidJointSource | undefined =
      HUMANOID_JOINT_SOURCES.get(object);
    if (source !== undefined)
      for (const figure of source(NEEDED_SET))
        if (figure.bones.size !== 0) collected.push(figure);
    if (
      isSkinnedMesh(object) &&
      !readPartSkin(object) &&
      !skeletons.has(object.skeleton)
    ) {
      skeletons.add(object.skeleton);
      const bones: Map<AutoMovieHumanoidBone, THREE.Vector3> = new Map();
      let placement: THREE.Bone | undefined;
      for (const bone of object.skeleton.bones)
        if (NEEDED_SET.has(bone.name)) {
          bones.set(
            bone.name as AutoMovieHumanoidBone,
            new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld),
          );
          if (placement === undefined || bone.name === "head")
            placement = bone;
        }
      if (placement !== undefined)
        collected.push({
          bones,
          handedness: readPoseHandedness(placement.matrixWorld),
        });
    }
    for (const child of object.children) visit(child);
  }
}
