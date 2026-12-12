import type { AutoMovieHumanoidBone, IAutoMovieGeometryError, IAutoMovieModelPart } from "@automovie/interface";
import * as THREE from "three";

import { INSPECTION_IDENTITY_KEY } from "../inspection-identity/INSPECTION_IDENTITY_KEY";
import { applySceneObjectTransform } from "../skeletal-pose/applySceneObjectTransform";

/** Retain authored placement and part-skin joint identity when a surface is unavailable. */
export function placeUndrawnModelPart(
  part: IAutoMovieModelPart,
  root: THREE.Group,
  bones: ReadonlyMap<AutoMovieHumanoidBone, THREE.Bone>,
  parts: Map<string, THREE.Object3D>,
  findings: readonly IAutoMovieGeometryError[],
): void {
  const parent: THREE.Group | THREE.Bone | undefined = part.attachedBone === null ? root : bones.get(part.attachedBone);
  if (parent === undefined)
    throw new Error(`part "${part.id}" attachedBone references missing bone "${part.attachedBone}"`, { cause: findings });
  const placement: THREE.Group = new THREE.Group();
  placement.name = part.name ?? part.id;
  if (placement.name !== part.id) placement.userData[INSPECTION_IDENTITY_KEY] = part.id;
  if (part.transform !== null) applySceneObjectTransform(placement, part.transform);
  parent.add(placement);
  parts.set(part.id, placement);
}
