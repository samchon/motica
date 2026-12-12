import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Report a refused capture request with its authored input address. */
export function refuseCaptureAdmission(
  type: IAutoMovieCaptureAdmissionError["type"],
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieCaptureAdmissionError> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "inspection",
      kind: "capture-admission",
      severity: "error",
      type,
      path,
      value,
      expected,
      reason,
      fix,
    }],
  };
}
