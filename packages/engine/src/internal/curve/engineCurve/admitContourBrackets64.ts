import type {
  IAutoMovieContourLoft64,
  IAutoMovieGeometryError,
  IAutoMoviePlanContourSlabs64Props,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";

/** Address explicit intervals and events in the retained adjacent cuts. */
export function admitContourBrackets64(
  slices: IAutoMoviePlanContourSlabs64Props["slices"],
  intervals: readonly IAutoMovieContourLoft64.IInterval[],
  events: readonly IAutoMovieContourLoft64.IEvent[],
): IAutoMovieResult<(number | undefined)[], IAutoMovieGeometryError, (number | undefined)[] | null> {
  const stations: Map<number, number> = new Map();
  for (const [index, slice] of slices.entries()) stations.set(slice.y, index);
  const slabs: (number | undefined)[] = [];
  const errors: IAutoMovieGeometryError[] = [];
  function slab(before: number, after: number): number | undefined {
    const lower: number | undefined = stations.get(before);
    const upper: number | undefined = stations.get(after);
    return lower !== undefined && lower + 1 === upper ? upper : undefined;
  }
  for (const [index, interval] of intervals.entries()) {
    const at: number | undefined = slab(interval.beforeMm, interval.afterMm);
    slabs.push(at);
    if (at === undefined)
      errors.push(...refuseGeometry(
        "surface",
        "Explicit contour interval addresses must select an adjacent saved pair",
        {
          path: `$input.intervals[${index}]`,
          value: interval,
          expected: "The adjacent retained lower and upper cut coordinates.",
          fix: "Address the interval using two consecutive retained sections.",
        },
      ).errors);
  }
  let eventBracketsAdmitted: boolean = true;
  for (const [index, event] of events.entries())
    if (slab(event.beforeMm, event.afterMm) === undefined) {
      eventBracketsAdmitted = false;
      errors.push(...refuseGeometry(
        "surface",
        "Explicit contour events require adjacent saved brackets",
        {
          path: `$input.events[${index}]`,
          value: event,
          expected: "The adjacent retained lower and upper cut coordinates.",
          fix: "Declare the event against the consecutive sections that bracket it.",
        },
      ).errors);
    }
  return errors.length === 0
    ? { success: true, value: slabs }
    : { success: false, value: eventBracketsAdmitted ? slabs : null, errors };
}
