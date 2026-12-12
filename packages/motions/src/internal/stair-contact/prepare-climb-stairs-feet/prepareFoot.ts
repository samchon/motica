import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieMotionHumanFoot } from "@automovie/interface";

import { prepareMotionIntervalLinear } from "../../phase-clock/prepareMotionIntervalLinear";
import type { IClimbStairsFeetFoot } from "../IClimbStairsFeetFoot";
import type { IClimbStairsPrintsEntry } from "../IClimbStairsPrintsEntry";
import type { IClimbStairsFeetSwing } from "./IClimbStairsFeetSwing";
import type { IInterval } from "./IInterval";

/**
 * One foot over its stances and swings.
 */
export function prepareFoot(
  prints: readonly IClimbStairsPrintsEntry[],
  swing: IClimbStairsFeetSwing,
): ((t: number) => IClimbStairsFeetFoot) & IPreparedStairFootReader {
  const intervals: IInterval[] = prints.flatMap(
    ({ print, move }: IClimbStairsPrintsEntry, index: number): IInterval[] => {
      if (move === undefined) return [];
      const from: IAutoMovieMotionHumanFoot.IPlacement =
        prints[index - 1]!.print.placement;
      return [
        {
          start: move.start,
          end: move.end,
          standing: { placement: from, print: index - 1 },
          ratio: prepareMotionIntervalLinear(move.start, move.end),
          swing: swing(from, print.placement),
        },
      ];
    },
  );
  const landed: IClimbStairsFeetFoot = {
    placement: prints.at(-1)!.print.placement,
    print: prints.length - 1,
  };
  const after: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      intervals.length,
      (index: number): number => intervals[index]!.end,
    );
  const read = (t: number): IClimbStairsFeetFoot => {
    const interval: IInterval | undefined = intervals[after(t)];
    if (interval === undefined) return landed;
    if (t < interval.start) return interval.standing;
    return interval.swing(interval.ratio(t));
  };
  return Object.assign(read, { breaks: intervals.flatMap(({ start, end, swing }) => [
    start,
    ...swing.breaks.map((share) => start + (end - start) * share),
    end,
  ]) });
}

/** A sample of one stair foot with its prepared event times. */
interface IPreparedStairFootReader {
  breaks: readonly number[];
}
