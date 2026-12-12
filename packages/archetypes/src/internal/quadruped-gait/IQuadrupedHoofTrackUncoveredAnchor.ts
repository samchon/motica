import type { IAutoMovieArchetypeError } from "@automovie/interface";

/** The original findings for a required foothold that has no surface. */
export interface IQuadrupedHoofTrackUncoveredAnchor {
  kind: "uncovered";
  errors: readonly IAutoMovieArchetypeError[];
  warnings?: readonly IAutoMovieArchetypeError[];
}
