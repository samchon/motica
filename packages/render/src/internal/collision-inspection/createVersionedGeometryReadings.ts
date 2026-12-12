import type * as THREE from "three";

import type { IRigidGeometry } from "../displayed-geometry/IRigidGeometry";
import { readRigidDisplayedGeometry } from "../displayed-geometry/readRigidDisplayedGeometry";
import type { ICollisionGeometryReadings } from "./ICollisionGeometryReadings";
import type { ITopologyInput } from "./ITopologyInput";
import type { IVersionedRigidGeometry } from "./IVersionedRigidGeometry";
import { matchesTopologyInput } from "./matchesTopologyInput";
import { readTopologyInput } from "./readTopologyInput";

/**
 * Create a cross-frame rigid geometry reading registry whose entries invalidate
 * automatically whenever a geometry's position/index buffers, versions, draw
 * range or morph targets change.
 *
 * Follows the persistent local geometry cache architecture of FCL `BVHModel`
 * (`ae86ecde7880`, `include/fcl/geometry/bvh/BVH_model.h`, BSD-3-Clause) and
 * Bullet3 `btBvhTriangleMeshShape` (`d3afe76132fc`, zlib): rigid local topology
 * and box proofs are derived once per resident geometry version instead of
 * rebuilt on every frame or motion subdivision.
 */
export function createVersionedGeometryReadings(): ICollisionGeometryReadings {
  const entries: WeakMap<THREE.BufferGeometry, IVersionedRigidGeometry> =
    new WeakMap();
  function readRigid(geometry: THREE.BufferGeometry): IRigidGeometry {
    const hasMorphTargets: boolean = Boolean(
      geometry.morphAttributes.position?.length,
    );
    const previous: IVersionedRigidGeometry | undefined = entries.get(geometry);
    // A synced proxy reads its geometry every frame, so a hit builds nothing.
    if (
      previous !== undefined &&
      previous.hasMorphTargets === hasMorphTargets &&
      matchesTopologyInput(previous.input, geometry)
    )
      return previous.rigid;
    const input: ITopologyInput | null = readTopologyInput(geometry);
    const rigid: IRigidGeometry = readRigidDisplayedGeometry(geometry);
    entries.set(geometry, { input, hasMorphTargets, rigid });
    return rigid;
  }
  return {
    boxes: new Map(),
    rigid: new Map(),
    readRigid,
    readBox: (geometry: THREE.BufferGeometry): THREE.Box3 | null =>
      readRigid(geometry).localBox,
  };
}
