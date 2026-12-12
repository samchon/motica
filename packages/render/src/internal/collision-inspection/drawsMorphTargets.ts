import type * as THREE from "three";

import { isMorphRegionMesh } from "../scene-assembly/isMorphRegionMesh";

/**
 * Whether a collected part mesh draws morph targets, on its own geometry or on
 * the morph region pieces hung under it, which collision reads with the part.
 */
export function drawsMorphTargets(mesh: THREE.Mesh): boolean {
  return (
    Boolean(mesh.geometry.morphAttributes.position?.length) ||
    mesh.children.some(isMorphRegionMesh)
  );
}
