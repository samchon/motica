import * as THREE from "three";

import type { ICollisionTopology } from "./ICollisionTopology";
import { TOPOLOGY } from "./TOPOLOGY";

export interface IBoundGeometry extends THREE.BufferGeometry {
  readonly [TOPOLOGY]?: () => ICollisionTopology | null;
}
