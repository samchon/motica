import type * as THREE from "three";

import type { PosedSkinnedMesh } from "./PosedSkinnedMesh";

/** One draw in a skinned part, with its reusable mesh-local output. */
export interface ISkinReadbackPiece {
  part: string;
  mesh: PosedSkinnedMesh;
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  positions: Float32Array;
}
