import type { AutoMovieVector3Tuple } from "./AutoMovieVector3Tuple";
import type { IAutoMovieCurve64 } from "./IAutoMovieCurve64";

/** A polynomial position and derivative on all three axes. */
export interface IAutoMovieBernsteinCurvePiece64Polynomial
  extends IAutoMovieCurve64.IPieceMetadata {
  /** Selects polynomial evaluation. */
  primitive: "polynomialBezier";

  /**
   * Nonnegative integer degree.
   *
   * @minimum 0
   */
  degree: number;

  /** `degree + 1` position coefficients in millimetres and Bernstein order. */
  controls: readonly Readonly<AutoMovieVector3Tuple>[];
}
