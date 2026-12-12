import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanPartRefusal } from "./IHumanPartRefusal";


/**
 * Refuse a motion that plans more than one ballistic flight, the base's
 * counted.
 */
export function admitHumanFlights(
  base: IAutoMovieMotionHumanPreparedPart,
  parts: readonly IAutoMovieMotionHumanPreparedPart[],
): IHumanPartRefusal | undefined {
  let flights: number = 0;
  let conflicting: number | undefined;
  for (const [i, part] of parts.entries()) {
    flights += part.flights;
    if (flights > 1 || (flights === 1 && base.flights > 0)) conflicting ??= i + 1;
  }
  if (conflicting !== undefined)
    return { part: conflicting, finding: toHumanMotionError({
      kind: "affordance",
      axis: "flight",
      value: flights,
      reason: "an act plans one ballistic flight at most",
      fix: "plan the second flight in an action of its own",
    }) };
  return undefined;
}
