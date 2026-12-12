import type { AutoMovieEnginePlanarSupport } from "@automovie/engine";

/** Nominal terminal position and distal headings for one transfer sample. */
export interface IQuadrupedRestSupportPreference {
  readonly position: number;
  readonly directions: AutoMovieEnginePlanarSupport.IPreferredDistal;
}
