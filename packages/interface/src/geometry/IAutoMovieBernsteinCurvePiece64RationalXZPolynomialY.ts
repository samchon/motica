import type { IAutoMovieBernsteinCurvePiece64 } from "./IAutoMovieBernsteinCurvePiece64";

/** Rational XZ with an independently evaluated polynomial Y. */
export interface IAutoMovieBernsteinCurvePiece64RationalXZPolynomialY
  extends IAutoMovieBernsteinCurvePiece64.IRationalCoefficients {
  /** Selects rational evaluation on XZ and polynomial evaluation on Y. */
  primitive: "rationalXZPolynomialYBezier";

  /**
   * Nonempty longitudinal Bernstein coefficients in millimetres. Their count
   * minus one gives the Y degree. The evaluator uses this field for the final
   * Y position and derivative, while the optional cache describes the XYZ
   * numerator and weight quotient before Y replacement.
   *
   * @minItems 1
   */
  polynomialYControls: readonly number[];
}
