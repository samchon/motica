import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  prepareAvailableHumanReadTime,
} from "../frame-composition/prepareAvailableHumanReadTime";
import { prepareReadHumanFrame } from "../frame-composition/prepareReadHumanFrame";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { HumanPerformanceFrameReader } from "./HumanPerformanceFrameReader";
import type { HumanReadRefusalAxis } from "./HumanReadRefusalAxis";
import type { IHumanFrame } from "./IHumanFrame";

/** The displayed frame after any placement a time read demands. */
export function prepareAvailableHumanPerformanceFrame(
  self: IHumanPerformanceState,
  person: IAutoMovieMotionHumanSegment.IPerson,
  axis: HumanReadRefusalAxis,
  met?: number,
): (...args: Parameters<HumanPerformanceFrameReader>) => IAutoMovieResult<IHumanFrame, IAutoMovieMotionError> {
  const frame: HumanPerformanceFrameReader = prepareReadHumanFrame(person);
  const cleared: ReturnType<typeof prepareAvailableHumanReadTime> = prepareAvailableHumanReadTime(
    self,
    person,
    axis,
    met,
  );
  return (
    t: number,
    channels?: Parameters<HumanPerformanceFrameReader>[1],
  ): IAutoMovieResult<IHumanFrame, IAutoMovieMotionError> => {
    const placed: ReturnType<typeof cleared> = cleared(t);
    if (placed.success) return { ...placed, value: frame(placed.value, channels) };
    // An unresolved future has no action to sample. Keep the last placed
    // posture for the preview, without extending it through an idle interval.
    return { ...placed, value: frame(person.segments.at(-1)?.end ?? 0, channels) };
  };
}
