import type * as THREE from "three";

import type { CONTACT_BINDING } from "./CONTACT_BINDING";
import type { IContactBinding } from "./IContactBinding";

/** A part owns its projection. A null binding delegates to the parent part. */
export interface IContactMesh extends THREE.Object3D {
  [CONTACT_BINDING]?: IContactBinding | null;
}
