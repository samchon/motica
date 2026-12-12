import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanRidePostingPosting } from "./IHumanRidePostingPosting";
import type { IHumanRidePostingRising } from "./IHumanRidePostingRising";
import type { IWindow } from "./prepareHumanRidePosting-operations/IWindow";
import { createHumanRangeRefusal } from "../../human-refusal-diagnostics/createHumanRangeRefusal";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A rising trot's posting: the seat lifts off the saddle along the mount's own
 * up by `post · sin²(π s)` over each stride's progress `s` and comes back once
 * a stride, the stride read from a stride time or between the instants of a cue
 * track (the mount's own strides); outside a cue track's strides, and without a
 * rising, the seat stays down.
 * Parameter rising: The stride time, the cue track's sorted strides, or none.
 * Parameter start: The ride's film start, seconds.
 * Parameter post: The posting's height, metres.
 * Returns: The seat's lift at a second of the ride.
 * When the stride time has no length, or the cue track
 * holds fewer than two instants.
 */
export function prepareHumanRidePosting(
  rising: IHumanRidePostingRising | undefined,
  start: number,
  post: number,
): IAutoMovieResult<IHumanRidePostingPosting, IAutoMovieMotionError, null> {
  if (rising?.kind === "period" && !(rising.duration > 0))
    return createHumanRangeRefusal(
      "rising", rising.duration,
      { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" },
      (props) => refuseHumanMotion(props, start),
    );
  if (rising?.kind === "strides" && rising.strides.length < 2)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "rising",
      value: rising.cue,
      feasible: null,
      reason: `the cue track ${rising.cue} holds ${rising.strides.length} instants, and a stride lies between two`,
      fix: "give a cue track with the mount's strides, or the stride time in seconds",
    }, start);
  const windows: readonly IWindow[] =
    rising?.kind === "strides"
      ? rising.strides.slice(0, -1).map(
          (begin: number, i: number): IWindow => ({
            start: begin,
            end: rising.strides[i + 1]!,
            span: rising.strides[i + 1]! - begin,
          }),
        )
      : [];
  const holding: (t: number) => IWindow | undefined =
    AutoMovieEngineKeyframeSearch.prepareFirstContaining(windows);
  function stride(t: number): number | undefined {
    if (rising === undefined) return undefined;
    if (rising.kind === "period") return (t / rising.duration) % 1;
    const film: number = start + t;
    const window: IWindow | undefined = holding(film);
    return window === undefined
      ? undefined
      : (film - window.start) / window.span;
  }
  const value: IHumanRidePostingPosting = {
    stride,
    lift: (t: number): number => {
      const through: number | undefined = stride(t);
      return through === undefined
        ? 0
        : post * Math.sin(Math.PI * through) ** 2;
    },
  };
  return { success: true, value };
}
