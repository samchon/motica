import type { IAutoMovieVideoEncodingError } from "@automovie/interface";

/** Report the authored or host failure at the film sound input that caused it. */
export function filmSoundFinding(
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
  filmTime?: number,
): IAutoMovieVideoEncodingError {
  return {
    domain: "video-encoding", kind: "audio", severity: "error",
    path, value, expected, reason, fix,
    ...(filmTime === undefined ? {} : { location: { filmTime } }),
  };
}
