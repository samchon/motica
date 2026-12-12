import type * as THREE from "three";

import type { PosedSkinnedMesh } from "./PosedSkinnedMesh";

/** Bind the same source-vertex projection to each drawn instance of a part. */
export interface IPreparedRenderContact {
  (pieces: readonly PosedSkinnedMesh[], owned?: THREE.BufferGeometry[]): void;
}
