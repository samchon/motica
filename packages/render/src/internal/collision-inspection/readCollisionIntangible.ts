import type * as THREE from "three";

import type { IRecord } from "./IRecord";
import { KEY } from "./KEY";

/** Whether a drawn object roots a subtree recorded as no solid. */
export function readCollisionIntangible(object: THREE.Object3D): boolean {
  const record: IRecord | undefined = object.userData[KEY];
  return record?.kind === "intangible";
}
