import type { IAutoMoviePhysicalPlaybackError, IAutoMovieResult } from "@automovie/interface";

/** Report a physical archive failure before publishing its value. */
export function refusePhysicalPlayback(
  kind: IAutoMoviePhysicalPlaybackError["kind"],
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalPlaybackError> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "physical-playback",
      kind,
      severity: "error",
      path,
      value,
      expected,
      reason,
      fix,
    }],
  };
}
