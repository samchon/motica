import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A geometric operation could not realize its input. */
export type IAutoMovieGeometryError = IAutoMovieErrorBase<
  "geometry",
  "construction" | "measurement" | "mesh" | "surface"
>;
