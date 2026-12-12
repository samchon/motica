import type { IAutoMovieVideoEncodingError } from "@automovie/interface";

/** Identify the host operation that failed and retain its original cause. */
export function videoBackendFailure(
  kind: "audio" | "draw" | "encode" | "cleanup",
  path: string,
  cause: unknown,
  filmTime?: number,
): IAutoMovieVideoEncodingError {
  return {
    domain: "video-encoding",
    kind,
    severity: "error",
    path,
    value: cause,
    expected: "The video host completes the requested operation.",
    reason: cause instanceof Error ? cause.message : String(cause),
    fix: "Address the reported host failure before retrying.",
    ...(filmTime === undefined ? {} : { location: { filmTime } }),
  };
}
