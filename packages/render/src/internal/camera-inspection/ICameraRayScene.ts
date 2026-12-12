import type { Frustum, Matrix4 } from "three";

import type { ICameraRayCandidate } from "./ICameraRayCandidate";

/** Camera projection and drawable bounds shared by one headless sample. */
export interface ICameraRayScene {
  projection: Matrix4;
  inverse: Matrix4;
  frustum: Frustum;
  candidates: readonly ICameraRayCandidate[];
}
