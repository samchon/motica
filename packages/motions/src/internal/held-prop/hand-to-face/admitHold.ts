import type {
  IAutoMovieMotionHumanHandToFace,
  IAutoMovieMotionHumanHandToFaceHold,
} from "@automovie/interface";

/**
 * Resolve a literal duration to a fixed hold.
 */
export function admitHold(
  input: IAutoMovieMotionHumanHandToFace.HoldInput,
): IAutoMovieMotionHumanHandToFaceHold {
  return typeof input === "number" ? { type: "seconds", duration: input } : input;
}
