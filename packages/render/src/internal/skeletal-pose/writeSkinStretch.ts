import * as THREE from "three";

import type { ISkinPoseMesh } from "./ISkinPoseMesh";
import { isHelperStretchSkeleton } from "./isHelperStretchSkeleton";

/**
 * Write slot `j`'s stretch in the mesh's bind frame, `inverse(bindMatrix) *
 * S_j * bindMatrix` with `S_j` the {@link HelperStretchSkeleton}'s stretch,
 * as three rows of four into `out` at `offset`; identity for a slot or
 * skeleton without one. Returns whether any number changed.
 */
export function writeSkinStretch(
  mesh: ISkinPoseMesh,
  inverseBind: THREE.Matrix4,
  j: number,
  out: Float64Array,
  offset: number,
): boolean {
  const skeleton: THREE.Skeleton = mesh.skeleton;
  if (isHelperStretchSkeleton(skeleton) && skeleton.readStretch(j, _matrix))
    _matrix.premultiply(inverseBind).multiply(mesh.bindMatrix);
  else _matrix.identity();
  const e: number[] = _matrix.elements;
  let changed: boolean = false;
  for (let row: number = 0; row < 3; ++row)
    for (let column: number = 0; column < 4; ++column) {
      const value: number = e[column * 4 + row]!;
      const at: number = offset + row * 4 + column;
      if (out[at] !== value) {
        out[at] = value;
        changed = true;
      }
    }
  return changed;
}

const _matrix: THREE.Matrix4 = new THREE.Matrix4();
