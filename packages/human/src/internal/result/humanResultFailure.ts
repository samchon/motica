import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

/**
 * Identify the first unavailable input at a geometric operation's boundary.
 *
 * @param reason Why the input was refused.
 * @param path The input or axis whose value was refused.
 * @param value The rejected value or measured premise.
 * @param expected The input condition that would admit the operation.
 * @param kind The producer category, measurement when omitted.
 * @returns The failure record.
 */
export function humanResultFailure<Reason extends string>(
  reason: Reason,
  path: string,
  value: unknown,
  expected: string,
  kind: IAutoMovieGeometryError["kind"] = "measurement",
): IAutoMovieResult.IFailure<null, IHumanGeometryFailure<Reason>> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "geometry",
      kind,
      severity: "error",
      path,
      value,
      expected,
      reason,
      fix: `Check ${path} and supply ${expected}.`,
    }],
  };
}

/** A geometry finding with its originating reason preserved. */
interface IHumanGeometryFailure<Reason extends string> extends IAutoMovieGeometryError {
  readonly reason: Reason;
}
