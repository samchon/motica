import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IJointTransform } from "./IJointTransform";

export type VertexBlend = (
  joints: readonly IJointTransform[],
  vertex: number,
  point: IAutoMovieVector3,
) => IAutoMovieVector3;
