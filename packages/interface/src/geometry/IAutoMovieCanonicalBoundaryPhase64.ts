/**
 * One exact normalized dyadic boundary coordinate and its binary64 numeric
 * view.
 *
 * AutoMovieEngineCanonicalBoundary64.phase constructs the exact affine
 * combination of admitted binary64 endpoints. The key is d:<odd hexadecimal
 * numerator>p<binary exponent>, with d:0p0 for zero. local, compare and inverse
 * admit the key and require its rounded value to agree with value. Authority
 * identity is deliberately separate and must be supplied by the caller. Two
 * distinct exact phases may have the same numeric view and must remain
 * distinct.
 */
export interface IAutoMovieCanonicalBoundaryPhase64 {
  /**
   * Finite normalized coordinate in [0,1], rounded once to nearest with ties to
   * even; exact endpoints retain their original signed zero.
   *
   * @minimum 0
   * @maximum 1
   */
  value: number;
  /**
   * Canonical exact dyadic encoding admitted by the boundary arithmetic;
   * preserve it across restrictions instead of reconstructing it from value.
   */
  key: string;
}
