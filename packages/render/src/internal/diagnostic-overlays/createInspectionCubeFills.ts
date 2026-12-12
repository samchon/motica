import * as THREE from "three";

import { COLOR } from "./COLOR";
import { HALF_SIDE_METRES } from "./HALF_SIDE_METRES";

/** Draw a batch of five-centimetre translucent boxes at motion error points. */
export function createInspectionCubeFills(
  count: number,
): THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial> {
  const side: number = 2 * HALF_SIDE_METRES;
  const mesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial> =
    new THREE.InstancedMesh(
      new THREE.BoxGeometry(side, side, side),
      new THREE.MeshBasicMaterial({
        color: COLOR,
        transparent: true,
        opacity: 0.16,
        depthTest: false,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
      count,
    );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = Number.MAX_SAFE_INTEGER - 1;
  return mesh;
}
