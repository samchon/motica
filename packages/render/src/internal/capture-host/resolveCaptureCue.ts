import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureSubject,
  IAutoMoviePlaybackEvent,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseCaptureAdmission } from "./refuseCaptureAdmission";

/**
 * Resolve one played cue on the shot and output clocks.
 *
 * Use a zero-based sequence entry to disambiguate repeats. Report a missing,
 * ambiguous or out-of-range cue by subject and id.
 */
export function resolveCaptureCue(
  subject: Pick<
    IAutoMovieCaptureSubject,
    "name" | "durationSeconds" | "playedCues"
  >,
  cue: IAutoMovieCapturePlanRequest.ICue,
): IAutoMovieResult<Readonly<IAutoMoviePlaybackEvent>, IAutoMovieCaptureAdmissionError, null> {
  const matching: readonly IAutoMoviePlaybackEvent[] = (
    subject.playedCues ?? []
  ).filter((event: IAutoMoviePlaybackEvent): boolean => event.id === cue.id);
  const candidates: readonly IAutoMoviePlaybackEvent[] =
    cue.entry === undefined
      ? matching
      : matching.filter(
          (event: IAutoMoviePlaybackEvent): boolean =>
            event.entry === cue.entry,
        );
  if (candidates.length !== 1) {
    const listed: string = matching
      .map(
        (event: IAutoMoviePlaybackEvent): string =>
          `entry ${event.entry} at ${event.globalTime} s`,
      )
      .join(", ");
    if (candidates.length === 0)
      return refuseCaptureAdmission(
        "clock",
        cue.entry === undefined ? "request.cue.id" : "request.cue.entry",
        { cue, matches: matching },
        "An occurrence of the source cue at the requested sequence entry.",
        `Subject ${subject.name} has no played cue "${cue.id}"${cue.entry === undefined ? "" : ` at entry ${cue.entry}`}.${listed.length === 0 ? "" : ` Available: ${listed}.`}`,
        "Select a played cue and an available sequence entry.",
      );
    return refuseCaptureAdmission(
      "clock",
      "request.cue.entry",
      { cue, matches: candidates },
      "Exactly one played occurrence.",
      `Subject ${subject.name} plays cue "${cue.id}" more than once: ${listed}. Supply entry to choose one occurrence.`,
      "Supply the entry of the occurrence to draw.",
    );
  }
  const selected: IAutoMoviePlaybackEvent = candidates[0]!;
  // The played clock must land on the subject, and the copied source time
  // must be the event the shot authored.
  if (
    selected.time !== selected.shotTime ||
    !Number.isFinite(selected.globalTime) ||
    selected.globalTime < 0 ||
    selected.globalTime > subject.durationSeconds
  )
    return refuseCaptureAdmission(
      "clock",
      "subject.playedCues",
      selected,
      "Matching shot time and a global time within the subject.",
      `Subject ${subject.name} has invalid source timing for played cue "${cue.id}".`,
      "Correct the source cue's played timing.",
    );
  return { success: true, value: structuredClone(selected) };
}
