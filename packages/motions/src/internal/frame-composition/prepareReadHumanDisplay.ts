import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanComposed,
} from "@automovie/interface";

import { prepareFindEnteredHumanSegment } from "../action-placement/prepareFindEnteredHumanSegment";
import type { IHumanFramePerson } from "./IHumanFramePerson";
import type { IHumanFrameSegment } from "./IHumanFrameSegment";

/**
 * Bind a person's display clock, including placement that can settle during a
 * read.
 *
 * Past the end of the last action the clock holds that action's end. An action
 * chosen through the entry allowance is read from its entry. `held` tells the
 * reader the shown second was held back from the asked one.
 */
export function prepareReadHumanDisplay<Sample>(
  person: IHumanFramePerson,
  read: (
    time: number,
    segment: IHumanFrameSegment | undefined,
    channels: readonly AutoMovieMotionHumanChannel[] | undefined,
    near: IAutoMovieMotionHumanComposed.INear | undefined,
    entering: number | undefined,
    held: boolean,
    requested: number,
  ) => Sample,
): (
  t: number,
  channels?: readonly AutoMovieMotionHumanChannel[],
  near?: IAutoMovieMotionHumanComposed.INear,
  entering?: number,
) => Sample {
  const placed: (t: number) => IHumanFrameSegment | undefined =
    prepareFindEnteredHumanSegment(person.segments);
  return (
    t: number,
    channels?: readonly AutoMovieMotionHumanChannel[],
    near?: IAutoMovieMotionHumanComposed.INear,
    entering?: number,
  ): Sample => {
    const settled: IHumanFramePerson["entered"] = person.entered;
    const entered: (t: number) => IHumanFrameSegment | undefined =
      settled ?? placed;
    const clamped: number = Math.min(
      t,
      person.segments.at(-1)?.end ?? Infinity,
    );
    const at: IHumanFrameSegment | undefined = entered(clamped);
    const shown: number = at?.composed.representative(clamped) ?? clamped;
    person.ready?.(shown);
    const segment: IHumanFrameSegment | undefined =
      settled === undefined
        ? (person.entered ?? placed)(shown)
        : shown === clamped ||
            (at !== undefined && at.entryTime <= shown && shown <= clamped)
          ? at
          : settled(shown);
    const time: number =
      segment === undefined ? shown : Math.max(shown, segment.entryTime);
    return read(
      time,
      segment,
      channels,
      near,
      entering,
      shown < clamped || clamped < t,
      t,
    );
  };
}
