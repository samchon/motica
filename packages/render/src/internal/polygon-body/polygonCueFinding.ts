import type { IAutoMovieMotionError, IAutoMoviePolygonBodyCue } from "@automovie/interface";

/** Address a body cue refusal on the actor's shot-local source clock. */
export function polygonCueFinding(
  cue: IAutoMoviePolygonBodyCue,
  index: number,
  finding: Pick<IAutoMovieMotionError, "kind" | "axis" | "value" | "expected" | "reason" | "fix">,
): IAutoMovieMotionError {
  return {
    ...finding,
    value: { cueSeconds: cue.at, observed: finding.value },
    domain: "motion",
    severity: "error",
    performer: cue.subject,
    act: cue.kind,
    instance: index + 1,
    path: `$input.cues[${index}].${finding.axis}`,
    feasible: null,
    location: { subject: cue.subject, act: cue.kind },
  };
}
