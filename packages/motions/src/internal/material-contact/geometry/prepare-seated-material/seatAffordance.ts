import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";


/**
 * The id of a carrier's one `seat` affordance, which a seat naming no point
 * sits on. A carrier with none has no receiving face; one with several refuses,
 * since the seat must then name which one it takes.
 */
export function seatAffordance(
  reader: IAutoMovieMotionHumanPropReader,
  filmTime: number,
): IAutoMovieResult<string | undefined, IAutoMovieMotionError, null> {
  const seats: readonly IAutoMovieAffordance[] = (
    reader.prop.affordances ?? []
  ).filter((affordance: IAutoMovieAffordance): boolean => affordance.kind === "seat");
  if (seats.length <= 1) return { success: true, value: seats[0]?.id };
  return refuseHumanMotion({
    kind: "parameter",
    axis: "seat.point",
    value: undefined,
    feasible: {
      kind: "alternatives",
      values: seats.map((affordance: IAutoMovieAffordance): string => affordance.id),
    },
    reason: `the carrier "${reader.prop.subject}" declares ${seats.length} seats and the seat names none of them`,
    fix: "name the seat's point on its carrier",
  }, filmTime);
}
