import * as THREE from "three";

import { RECORDED_PART } from "./RECORDED_PART";

/**
 * Resolve recorded members under `root` by uuid, for a restored record, a
 * changed hierarchy or a clone.
 *
 * An object answers to its own uuid first. A clone's part, whose uuid is new,
 * answers to the uuid stamped on it at binding, so a cloned body keeps its
 * recorded parts and exclusions. When two objects carry one stamp, the first
 * in traversal order answers.
 */
export function recordedPartsByUuid(
  root: THREE.Object3D,
): ReadonlyMap<string, THREE.Object3D> {
  const byUuid: Map<string, THREE.Object3D> = new Map();
  const stamped: THREE.Object3D[] = [];
  root.traverse((object: THREE.Object3D): void => {
    byUuid.set(object.uuid, object);
    if (object.userData[RECORDED_PART] !== undefined) stamped.push(object);
  });
  for (const object of stamped) {
    const recorded: unknown = object.userData[RECORDED_PART];
    if (typeof recorded === "string" && !byUuid.has(recorded))
      byUuid.set(recorded, object);
  }
  return byUuid;
}
