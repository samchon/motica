/** A feasible numeric range, with optional open ends or whole-number steps. */
export interface IAutoMovieErrorRange {
  /** Numeric range discriminant. */
  readonly kind: "range";

  /** Lower bound, or null when unbounded below. */
  readonly minimum: number | null;

  /** Upper bound, or null when unbounded above. */
  readonly maximum: number | null;

  /** Unit of both bounds, empty for a dimensionless number. */
  readonly unit: string;

  /** Whether only whole numbers are feasible. */
  readonly whole?: boolean;

  /** Excluded finite bounds. Both bounds are included when absent. */
  readonly open?: "minimum" | "maximum" | "both";
}
