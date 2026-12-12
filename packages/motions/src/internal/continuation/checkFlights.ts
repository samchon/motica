import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { refuse } from "./refuse";
import { same } from "./same";

/**
 * Require each prefix flight to have transferred custody before this branch
 * route.
 */
export function checkFlights(
  source: Pick<AutoMovieMotionHumanPerformance, "flights">,
  branch: Pick<AutoMovieMotionHumanPerformance, "flights">,
  prop: Pick<IAutoMovieMotionHumanProp, "subject">,
  join: number,
): IAutoMovieMotionError | undefined {
  function prefix(
    performance: Pick<AutoMovieMotionHumanPerformance, "flights">,
  ): IAutoMovieResult<unknown[][], IAutoMovieMotionError, null> {
    const value: unknown[][] = [];
    for (const flight of performance.flights(prop.subject)) {
      if (flight.launch >= join) continue;
      if (
        (flight.capturedAt ?? Infinity) >= join &&
        (flight.end >= join || (flight.legs?.length ?? 0) > 0)
      )
        return { success: false, value: null, errors: [refuse(
          "flight", { subject: prop.subject, launch: flight.launch, end: flight.end, capturedAt: flight.capturedAt },
          `flight of ${prop.subject} must settle or be captured before the join`,
          "choose a join after the flight settles or passes into held custody", join,
        )] };
      value.push([
        flight.source.entry,
        flight.launch,
        flight.published,
        flight.capturedAt,
        flight.contact,
      ]);
    }
    return { success: true, value };
  }
  const original = prefix(source);
  if (!original.success) return original.errors[0];
  const replacement = prefix(branch);
  if (!replacement.success) return replacement.errors[0];
  if (!same(original.value, replacement.value)) return refuse("suffix.flight", prop.subject,
    `the replacement changed a retained flight of ${prop.subject}`,
    "preserve the prop's original flight up to the join", join);
}
