import type {
  IAutoMovieCompiledInstanceSet,
  IAutoMovieInstanceSlot,
} from "@automovie/interface";
import * as THREE from "three";

import { toThreeVector } from "../scene-assembly/toThreeVector";

/**
 * One slot's batch matrix relative to its set's anchor: the slot's placed
 * rotation and per-axis scale, which the engine composes from the set's heading
 * and variation.
 */
export function instanceMatrix(
  slot: IAutoMovieInstanceSlot,
  anchor: IAutoMovieCompiledInstanceSet["anchor"],
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(
      slot.position.x - anchor.x,
      slot.position.y - anchor.y,
      slot.position.z - anchor.z,
    ),
    new THREE.Quaternion(
      slot.rotation.x,
      slot.rotation.y,
      slot.rotation.z,
      slot.rotation.w,
    ),
    toThreeVector(slot.scale3),
  );
}
