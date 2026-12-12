import type { IAutoMovieResult, IAutoMovieVideoEncodingError } from "@automovie/interface";

/** Report an inadmissible video input before starting a host operation. */
export function refuseVideoEncoding(
  kind: IAutoMovieVideoEncodingError["kind"],
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieVideoEncodingError> {
  return {
    success: false,
    value: null,
    errors: [
      {
        domain: "video-encoding",
        kind,
        severity: "error",
        path,
        value,
        expected,
        reason,
        fix,
      },
    ],
  };
}
