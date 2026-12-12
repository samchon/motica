import type { IAutoMovieVector3 } from "@automovie/interface";

/**
 * A ball on the table and its sphere's radius, metres.
 */
export interface IRolling {
  id: string;
  axis: string;
  centre: IAutoMovieVector3;
  radius: number;
}
