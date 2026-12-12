import type { AutoMovieMotionSampleSide } from "@automovie/interface";

import type {
  AutoMovieEngineMotionSampling,
} from "../../../motion/AutoMovieEngineMotionSampling";
import type { IPlaybackBoundary } from "./IPlaybackBoundary";
import type { IPlaybackClock } from "./IPlaybackClock";
import type { PlaybackRead } from "./PlaybackRead";
import { playbackBoundary } from "./playbackBoundary";
import { playbackSecond } from "./playbackSecond";
import { preparePlaybackClock } from "./preparePlaybackClock";

/**
 * Prepare a playback clock before choosing an approach side.
 *
 * The initial and final instants pin the interior approach of the window.
 * Use finite queries on an unbounded periodic clock. The source reader owns
 * its value and any derivative at the selected time and side.
 */
export function preparePlaybackTime(
  props: AutoMovieEngineMotionSampling.IPlaybackTime,
): AutoMovieEngineMotionSampling.PlaybackTimeResult<AutoMovieEngineMotionSampling.IBindPlaybackSide> {
  const prepared: ReturnType<
    typeof preparePlaybackClock<AutoMovieEngineMotionSampling.IPlaybackSecond>
  > = preparePlaybackClock(props, playbackSecond);
  if (!prepared.success) return prepared;
  const clock: IPlaybackClock<AutoMovieEngineMotionSampling.IPlaybackSecond> =
    prepared.value;
  const start: number = clock.open;
  const end: number = clock.close;
  if (start === end || clock.pointSource) {
    const held: AutoMovieEngineMotionSampling.IPlaybackSecond = {
      ...clock.bind(clock.pointSide)(start),
      rate: 0,
    };
    const read: PlaybackRead = (): AutoMovieEngineMotionSampling.IPlaybackSecond => held;
    return { success: true, value: (): PlaybackRead => read };
  }
  // An unbounded side of the window has no boundary.
  const opening: IPlaybackBoundary | undefined =
    start === -Infinity
      ? undefined
      : playbackBoundary(clock.bind("after")(start));
  const closing: IPlaybackBoundary | undefined =
    end === Infinity ? undefined : playbackBoundary(clock.bind("before")(end));
  if (opening === undefined && closing === undefined)
    return { success: true, value: clock.bind };
  return {
    success: true,
    value: (side: AutoMovieMotionSampleSide): PlaybackRead => {
      const read: PlaybackRead = clock.bind(side);
      const atStart: AutoMovieEngineMotionSampling.IPlaybackSecond | undefined =
        opening?.[
          side === "after" ? "inward" : side === "both" ? "both" : "held"
        ];
      const atEnd: AutoMovieEngineMotionSampling.IPlaybackSecond | undefined =
        closing?.[
          side === "before" ? "inward" : side === "both" ? "both" : "held"
        ];
      return (t: number): AutoMovieEngineMotionSampling.IPlaybackSecond => {
        if (t <= start && opening !== undefined)
          return t === start ? atStart! : opening.held;
        if (t >= end && closing !== undefined)
          return t === end ? atEnd! : closing.held;
        return read(t);
      };
    },
  };
}
