import type { AutoMovieEngineMotionSampling } from "../../../motion/AutoMovieEngineMotionSampling";

/** A finding about a named playback clock input. */
export function playbackRefusal(
  cause: AutoMovieEngineMotionSampling.PlaybackTimeFailure,
  axis: string,
  value: number,
  expected: string,
  fix: string,
): AutoMovieEngineMotionSampling.IPlaybackTimeError {
  return {
    domain: "constraint",
    kind: cause === "scale" ? "range" : "temporal",
    cause,
    severity: "error",
    path: `$input.${axis}`,
    value,
    expected,
    reason: `The clock's ${axis} of ${value} does not admit ${expected}.`,
    fix,
  };
}
