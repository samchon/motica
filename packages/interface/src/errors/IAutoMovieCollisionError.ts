import type { IAutoMovieErrorBase } from "../errors/IAutoMovieErrorBase";

/** Why a swept contact query could not prove clearance or sample a violation. */
export type IAutoMovieCollisionError = IAutoMovieErrorBase<
  "collision",
  "unsupported-motion" | "budget" | "precision"
>;
