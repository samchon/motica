import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

/**
 * Both records join consecutive samples of one scope, so they share a sample
 * exactly when their inspected sample intervals meet. The film clock dates
 * every sample, including one without an output frame. A separate first sample
 * keeps evidence at another film second on its original witness clock.
 */
export function sharesSample(
  range: IAutoMovieInspectionDiagnostics.ICoverageRange,
  episode: IAutoMovieInspectionDiagnostics.IEpisode,
): boolean {
  return (
    (episode.firstSample ?? episode.first.time).filmTime <= range.last.filmTime &&
    episode.last.filmTime >= range.first.filmTime
  );
}
