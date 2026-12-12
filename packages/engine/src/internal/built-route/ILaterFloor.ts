import type { IAutoMovieVector3 } from "@automovie/interface";

/** A future surface used to explain an unavailable endpoint or landing. */
export interface ILaterFloor {
  surface: string;
  availableFrom: number;
  holds(point: IAutoMovieVector3): boolean;
}
