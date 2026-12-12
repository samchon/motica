import type { IAutoMovieVector3 } from "@automovie/interface";

/** The scapula's smallest admitted turn and the attached fitted limb. */
export interface IQuadrupedForeSolution {
  /** The blade's right-handed turn about model +X, in radians. */
  turn: number;
  /** The four fitted bars as five model-space points in metres. */
  points: readonly IAutoMovieVector3[];
}
