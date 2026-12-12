import type * as THREE from "three";

import type { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";

/**
 * Whether an object is a morph region piece that `attachMorphRegionMesh` hung
 * under its part's mesh, which draws part of that part and is no part of its
 * own.
 *
 * The piece is unnamed, which is what makes inspection read it as its part, so
 * a named copy, such as an outline shell cloned from it, is not one.
 */
export function isMorphRegionMesh(
  object: THREE.Object3D,
): object is PosedSkinnedMesh {
  return (
    isAutoMovieSkinnedMesh(object) &&
    object.name === "" &&
    object.userData.automovieMorphRegion === true
  );
}
