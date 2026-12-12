import type { AutoMovieEnginePlanarSupport } from "@automovie/engine";

import type { IQuadrupedRestGoal } from "./IQuadrupedRestGoal";

/** One closed support key and the distal headings that generated it. */
export interface IQuadrupedProjectedRestGoal extends IQuadrupedRestGoal {
  readonly directions: AutoMovieEnginePlanarSupport.IPreferredDistal;
}
