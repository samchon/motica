import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanTrace,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanNumericDefault } from "../reach-placement/readHumanNumericDefault";
import type { IHumanTraceLimits } from "../trace-placement/IHumanTraceLimits";
import type { IHumanTraceSize } from "../trace-placement/IHumanTraceSize";
import { humanTraceLimits } from "../trace-placement/humanTraceLimits";
import { prepareHumanTraceScaled } from "../trace-placement/prepareHumanTraceScaled";
import type { IHumanTraceKeyedResult } from "./IHumanTraceKeyedResult";
import type { IHumanTracePathTimed } from "./IHumanTracePathTimed";
import type { IHumanTraceTimed } from "./IHumanTraceTimed";
import { humanTraceKeyed } from "./humanTraceKeyed";
import { humanTracePathLayout } from "./humanTracePathLayout";
import { humanTracePathTime } from "./humanTracePathTime";
import { humanTraceRatioTimes } from "./humanTraceRatioTimes";
import { sized } from "./prepare-human-trace-timed/sized";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A path laid out (`humanTracePathLayout`), timed under the hand's rate
 * limits and stretched uniformly over the window from `start` to `end`, its
 * pass's size drawn, with the uses of the defaults read. Refuses as the layout
 * does, and with `parameter` (axis `axis`) when the
 * window does not move forward or is shorter than the path's time-optimal
 * timing, with `feasible` the shortest window.
 */
export function prepareHumanTraceTimed(
  context: IAutoMovieMotionHumanActionContext,
  props: {
    path: IAutoMovieMotionHumanTrace.IPath;
    frame: IAutoMovieMotionFrameTarget;
    start: number;
    end: number;
    axis: string;
    label: string;
    ratios?: readonly number[];
  },
): IAutoMovieResult<IHumanTraceTimed, IAutoMovieMotionError, null> {
  const { start, end } = props;
  if (end <= start)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: props.axis,
      value: props.label,
      reason: `the path's window ends at ${end.toFixed(3)} s, not after its start at ${start.toFixed(3)} s`,
      fix: "name a closing instant after the opening one",
    }, context.offset + start);
  if (props.ratios !== undefined && props.path.type !== "polyline")
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "ratios",
      value: props.ratios,
      reason: "authored beats time the points of a polyline",
      fix: "give a polyline or omit ratios to time the circle by the hand's limits",
    }, context.offset + start);
  const layout: ReturnType<typeof humanTracePathLayout> = humanTracePathLayout(
    context,
    props.path,
    props.frame,
  );
  if (!layout.success) return layout;
  const points: IAutoMovieVector3[] = layout.value;
  const pivot: IAutoMovieVector3 =
    props.path.type === "polyline" ? points[0]! : { x: 0, y: 0, z: 0 };
  const { limit, uses }: IHumanTraceLimits = humanTraceLimits(context);
  const touch: IAutoMovieMotionHumanDefault.INumbered =
    readHumanNumericDefault(context, "contact.touch");
  const length: number = end - start;
  if (props.ratios !== undefined) {
    const clock: ReturnType<typeof humanTraceRatioTimes> = humanTraceRatioTimes(
      props.ratios,
      points.length,
      start,
      end,
      "a hand trace",
      context,
    );
    if (!clock.success) return clock;
    const times: readonly number[] = clock.value;
    const keyed: IHumanTraceKeyedResult = humanTraceKeyed(
      points,
      times,
      limit,
      touch.value,
    );
    if (keyed.stretch > 1) {
      const minimum: number = length * keyed.stretch;
      return refuseHumanMotion({
        performer: context.subject,
        kind: "parameter",
        axis: props.axis,
        value: length,
        feasible: { kind: "range", minimum, maximum: null, unit: "s" },
        reason: `the authored beats need at least ${minimum.toFixed(3)} s at the hand's rate limits, and their window is ${length.toFixed(3)} s`,
        fix: "lengthen the phase, give the fast segments more time, or shorten the path",
      }, context.offset + start);
    }
    const size: IHumanTraceSize = sized(context, props.path, keyed.room);
    const scaled: (point: IAutoMovieVector3) => IAutoMovieVector3 =
      prepareHumanTraceScaled(pivot, size.scale);
    const value: IHumanTraceTimed = {
      points,
      pivot,
      beats: { times, stops: keyed.stops, surfaces: keyed.surfaces },
      size,
      uses: [...uses, touch.use],
      local: (time: number): IAutoMovieVector3 => scaled(keyed.at(time)),
    };
    return { success: true, value };
  }
  const timing: IHumanTracePathTimed = humanTracePathTime(
    points,
    limit,
    touch.value,
  );
  if (timing.end > length)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: props.axis,
      value: length,
      feasible: {
        kind: "range",
        minimum: timing.end,
        maximum: null,
        unit: "s",
      },
      reason: `the path needs at least ${timing.end.toFixed(3)} s at the hand's rate limits, and its window is ${length.toFixed(3)} s`,
      fix: "lengthen the phase the path runs over, or shorten the path",
    }, context.offset + start);
  // The time-optimal timing stretched uniformly over the window.
  const stretch: number = timing.end / length;
  const size: IHumanTraceSize = sized(context, props.path, length / timing.end);
  const scaled: (point: IAutoMovieVector3) => IAutoMovieVector3 =
    prepareHumanTraceScaled(pivot, size.scale);
  const value: IHumanTraceTimed = {
    points,
    pivot,
    timed: timing,
    size,
    uses: [...uses, touch.use],
    local: (t: number): IAutoMovieVector3 =>
      scaled(timing.at((Math.min(end, Math.max(start, t)) - start) * stretch)),
  };
  return { success: true, value };
}
