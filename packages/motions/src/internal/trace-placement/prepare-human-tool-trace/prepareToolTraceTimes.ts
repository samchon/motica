import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { admitHumanTraceKeySeconds } from "../../trace-timing/admitHumanTraceKeySeconds";
import { humanTraceRatioTimes } from "../../trace-timing/humanTraceRatioTimes";
import type { IToolTraceClock } from "./IToolTraceClock";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Distance selects the segment and its progress. Cumulative length follows
 * three.js 55ac1a2b1c21705e768cac2d0542f48d7e69bd32,
 * src/extras/core/CurvePath.js. A straight segment has an exact affine read.
 */
export function prepareToolTraceTimes(
  context: IAutoMovieMotionHumanActionContext,
  points: readonly IAutoMovieVector3[],
  start: number,
  clock: IToolTraceClock,
): IAutoMovieResult<readonly number[], IAutoMovieMotionError, null> {
  if (clock.type === "window" && clock.ratios !== undefined)
    return humanTraceRatioTimes(clock.ratios, points.length, start, clock.end, "a held stroke", context);
  let end: number;
  let times: number[];
  const distances: number[] = [0];
  for (let i: number = 1; i < points.length; ++i)
      distances.push(
        distances[i - 1]! +
          AutoMovieEngineVector3.distance(points[i - 1]!, points[i]!),
      );
  const length: number = distances[distances.length - 1]!;
  if (clock.type === "pace") {
    if (clock.speed <= 0)
        return refuseHumanMotion({
          performer: context.subject,
          kind: "parameter",
          axis: "speed",
          value: clock.speed,
          reason: "the stroke needs a positive speed",
          fix: "give the course speed in metres per second",
        }, context.offset + start);
    end = start + length / clock.speed;
    if (end > clock.limit)
        return refuseHumanMotion({
          performer: context.subject,
          kind: "parameter",
          axis: "end",
          value: end,
          reason: "the stroke ends after the action at the requested speed",
          fix: "allow enough action time for the course length divided by its speed",
        }, context.offset + end);
    times = distances.map(
        (distance: number): number => start + distance / clock.speed,
      );
  } else {
    end = clock.end;
    times = distances.map(
        (distance: number): number => start + (end - start) * (distance / length),
      );
  }
  return admitHumanTraceKeySeconds(times, end, context, start);
}
