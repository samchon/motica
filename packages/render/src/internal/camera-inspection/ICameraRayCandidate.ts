import type { Box3, Mesh, Object3D } from "three";

import type { ICameraPixelRectangle } from "./ICameraPixelRectangle";

/** One drawable on the settled camera, with whichever geometric facts it admits. */
export interface ICameraRayCandidate {
  object: Object3D;
  mesh?: Mesh;
  triangles: number;
  bounds?: Box3;
  projected?: ICameraPixelRectangle;
}
