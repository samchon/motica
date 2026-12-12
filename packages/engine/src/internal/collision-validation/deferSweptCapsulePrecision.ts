import type {
  IAutoMovieCollisionError,
  IAutoMovieResult,
  IAutoMovieSweptCapsuleCollision,
} from "@automovie/interface";

/** Report a cell that cannot be resolved at the available precision. */
export function deferSweptCapsulePrecision(
  compared: number,
  startSeconds: number,
  endSeconds: number,
): IAutoMovieResult.IFailure<
  IAutoMovieSweptCapsuleCollision.IDeferred,
  IAutoMovieCollisionError
> {
  return {
    success: false,
    value: { type: "deferred", reason: "precision", compared },
    errors: [
      {
        domain: "collision",
        kind: "precision",
        severity: "error",
        path: "$input",
        value: { startSeconds, endSeconds },
        expected: "A sample and distance that can be resolved inside the sweep interval",
        reason: "The sweep could not resolve this interval at the available precision.",
        fix: "Use an interval and capsule geometry that can be represented on the source clock and world scale.",
      },
    ],
  };
}
