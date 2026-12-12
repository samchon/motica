import type { IAutoMovieMesh } from "@automovie/interface";

/** A drawn piece and its indices in the unsplit skin, absent for identity. */
export interface IMorphRegion extends IAutoMovieMesh {
  sourceVertices?: Int32Array;
}
