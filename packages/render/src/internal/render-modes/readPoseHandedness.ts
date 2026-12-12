import type * as THREE from "three";

/**
 * A world transform's handedness: `-1` when it mirrors (a negative
 * determinant), else `1`.
 */
export function readPoseHandedness(matrix: THREE.Matrix4): 1 | -1 {
  return matrix.determinant() < 0 ? -1 : 1;
}
