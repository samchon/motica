/** Whether a projected value overflowed binary64. */
// Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
export function isRecoveryCameraArithmeticOverflow(value: number): boolean {
  return Math.abs(value) === Infinity;
}
