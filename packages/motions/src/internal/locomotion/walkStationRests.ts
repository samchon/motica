import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanWalkStation,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * The film second a walk's station ends: its `until`, or its frame's rest.
 * @param context The walk's context.
 * @param station The station.
 * @param formationEnd The prepared formation's final second, if known.
 * @returns The second or the authored station's timing refusal.
 */
export function walkStationRests(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWalkStation.IStationed>,
  station: IAutoMovieMotionHumanFormation.IStation,
  formationEnd: number | null,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const end: number | null = station.end ?? formationEnd;
  if (end === null && station.formation.frame.kind === "fixed")
    return { success: true, value: context.offset };
  if (end === null)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "station.until",
      value: undefined,
      reason:
        "the station follows a guide, whose rest only the guide's own actions decide",
      fix: "give the station the film second it ends (until)",
    }]);
  if (end < context.offset)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "station.until",
      value: end,
      feasible: {
        kind: "range",
        minimum: context.offset,
        maximum: null,
        unit: "s",
      },
      reason: `the station ends at ${end.toFixed(3)} s, before the walk starts at ${context.offset.toFixed(3)} s`,
      fix: "start the walk before its station ends, or end the station later",
    }]);
  return { success: true, value: end };
}
