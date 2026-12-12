import type { IAutoMovieGeometryError } from "@automovie/interface";

/**
 * Only the original neighbouring-rail or sampled-normal premise can fail here.
 */
export type ISolidJoinNormalCheckFailure = {
  contract: "rails" | "unfolded blend";
  detail: string;
  findings?: readonly IAutoMovieGeometryError[];
};
