import type * as THREE from "three";

import { KEY } from "./KEY";

/**
 * Record that a drawn subtree is no solid, such as particle effects or a fluid
 * surface, so the collision collectors read none of its objects.
 */
export function bindCollisionIntangible(root: THREE.Object3D): void {
  root.userData[KEY] = { kind: "intangible" };
}
