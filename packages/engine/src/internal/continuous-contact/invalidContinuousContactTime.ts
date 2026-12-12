import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionInterval,
  IAutoMovieResolveContactEvents,
  IAutoMovieResult,
} from "@automovie/interface";

/** Locate a query with nonfinite or reversed seconds. */
export function invalidContinuousContactTime(
  value: IAutoMovieMotionInterval | number,
  axis: "time" | "maximumBracket" = "time",
): IAutoMovieResult.IFailure<IAutoMovieResolveContactEvents.IContinuousInvalidTime, IAutoMovieConstraintError> {
  const expected: string = axis === "time"
    ? "Finite seconds in ascending order"
    : "A positive finite bracket width in seconds";
  return {
    success: false,
    value: { type: "times" },
    errors: [
      {
        domain: "constraint",
        kind: "temporal",
        severity: "error",
        path: `$input.${axis}`,
        value: typeof value === "number" ? value : { ...value },
        expected,
        reason: "The contact query's time or bracket width is invalid.",
        fix: `Supply ${expected.toLowerCase()}.`,
      },
    ],
  };
}
