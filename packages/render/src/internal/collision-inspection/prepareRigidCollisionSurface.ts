import type * as THREE from "three";

import type { ICollisionPartSurface } from "./ICollisionPartSurface";
import type { ICollisionSurfaceBudget } from "./ICollisionSurfaceBudget";
import type { ICollisionTopology } from "./ICollisionTopology";
import type { IPreparedSurfaceRead } from "./IPreparedSurfaceRead";
import { RIGID_SURFACE_SNAPSHOTS } from "./RIGID_SURFACE_SNAPSHOTS";
import { prepareLazyPosedCollisionSurface } from "./prepareLazyPosedCollisionSurface";

/**
 * Prepare a rigid mesh's surface: its fixed topology under one world matrix.
 *
 * The surface is posed on first read, within the allowance, and is registered
 * with its rigid snapshot. Its vertex reader is built on that first read, so a
 * surface no pair reads never builds one.
 *
 * @param budget Posed vertices available on first read.
 * @param topology The drawn triangles.
 * @param world The world matrix copied at placement, never mutated after.
 * @returns The snapshot surface.
 */
export function prepareRigidCollisionSurface(
  budget: ICollisionSurfaceBudget,
  topology: ICollisionTopology,
  world: THREE.Matrix4,
): ICollisionPartSurface {
  const surface: ICollisionPartSurface = {
    read: prepareLazyPosedCollisionSurface(
      budget,
      topology,
      (): IPreparedSurfaceRead => ({
        pose: (vertex: number, target: THREE.Vector3): THREE.Vector3 =>
          target
            .fromBufferAttribute(topology.positions, vertex)
            .applyMatrix4(world),
        error: 0,
      }),
      undefined,
      false,
      true,
    ),
    snapshot: true,
  };
  RIGID_SURFACE_SNAPSHOTS.set(surface, { topology, world });
  return surface;
}
