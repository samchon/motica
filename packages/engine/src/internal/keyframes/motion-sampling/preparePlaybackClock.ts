import type {
  IAutoMovieMotionInterval,
  IAutoMovieMotionTimePlacement,
} from "@automovie/interface";

import type {
  AutoMovieEngineMotionSampling,
} from "../../../motion/AutoMovieEngineMotionSampling";
import type { IPlaybackClock } from "./IPlaybackClock";
import type { PlaybackProjection } from "./PlaybackProjection";
import type { ProjectedBinding } from "./ProjectedBinding";
import { playbackRefusal } from "./playbackRefusal";
import { preparePeriodicPlayback } from "./preparePeriodicPlayback";
import { preparePlaybackSlot } from "./preparePlaybackSlot";
import { prepareUnloopedPlayback } from "./prepareUnloopedPlayback";

/**
 * Validate a playback placement and bind its projected source reader.
 *
 * Seams, boundary values and loop legs are prepared once; each bound reader
 * only projects a parent second.
 */
export function preparePlaybackClock<T>(
  props: AutoMovieEngineMotionSampling.IPlaybackTime,
  project: PlaybackProjection<T>,
): AutoMovieEngineMotionSampling.PlaybackTimeResult<IPlaybackClock<T>> {
  const { source, parent, loop, placement, pointSide = "after" } = props;
  const { start, end }: IAutoMovieMotionInterval = source;
  const { start: open, end: close }: IAutoMovieMotionInterval = parent;
  const { offset, scale }: IAutoMovieMotionTimePlacement = placement;
  const errors: AutoMovieEngineMotionSampling.IPlaybackTimeError[] = [];
  if (start > end)
    errors.push(playbackRefusal(
      "interval",
      "source.end",
      end,
      `an ending second at or after ${start}`,
      "Order the source interval.",
    ));
  if (open > close)
    errors.push(playbackRefusal(
      "interval",
      "parent.end",
      close,
      `an ending second at or after ${open}`,
      "Order the parent window.",
    ));
  const rate: number = 1 / scale;
  // The reciprocal of the scale can overflow or underflow.
  if (rate === 0 || Math.abs(rate) === Infinity)
    errors.push(playbackRefusal(
      "scale",
      "placement.scale",
      scale,
      "a nonzero, representable reciprocal scale",
      "Use an invertible scale with a representable rate.",
    ));
  if (Math.abs(offset) === Infinity)
    errors.push(playbackRefusal(
      "scale",
      "placement.offset",
      offset,
      "a finite offset",
      "Use a finite placement offset.",
    ));
  if (errors.length !== 0) return { success: false, value: null, errors };

  const from: number = rate > 0 ? start : end;
  const to: number = rate > 0 ? end : start;
  const first: number = offset + scale * from;
  const last: number = offset + scale * to;
  const pointSource: boolean = start === end;
  if (loop !== "repeat" && loop !== "mirror") {
    if (from !== to && first >= last)
      return { success: false, value: null, errors: [playbackRefusal(
        "scale",
        "placement.scale",
        scale,
        "distinct projected source endpoints",
        "Separate the projected source endpoints.",
      )] };
    const bind: ProjectedBinding<T> = prepareUnloopedPlayback(
      from,
      to,
      first,
      last,
      offset,
      rate,
      project,
    );
    return {
      success: true,
      value: { pointSource, open, close, pointSide, bind },
    };
  }
  if (open === close && Math.abs(open) === Infinity)
    return { success: false, value: null, errors: [playbackRefusal(
      "interval",
      "parent.start",
      open,
      "a finite parent second for a point on a periodic clock",
      "Use a finite parent second for a periodic point.",
    )] };

  const scaleMagnitude: number = Math.abs(scale);
  const sourceSpan: number = end - start;
  // Opposite finite ends can overflow their own difference.
  const span: number =
    sourceSpan === Infinity
      ? scaleMagnitude * end - scaleMagnitude * start
      : scaleMagnitude * sourceSpan;
  const halfSpan: number = span / 2;
  const halfFirst: number = first / 2;
  const seam: (leg: number) => number = (leg: number): number => {
    if (leg === 0) return first;
    if (leg === 1) return last;
    // A far leg can overflow its distance.
    const distance: number = leg * span;
    return Math.abs(distance) === Infinity
      ? (halfFirst + leg * halfSpan) * 2
      : first + distance;
  };
  // The scaled span can overflow, and far seams can round onto the window.
  if (
    first >= last ||
    span <= 0 ||
    span === Infinity ||
    seam(-1) >= first ||
    last >= seam(2)
  )
    return { success: false, value: null, errors: [playbackRefusal(
      "loop",
      "source",
      span,
      "a positive source leg with distinct projected seams",
      "Use a positive source leg with distinct projected seams.",
    )] };

  const legAt: (t: number) => number = preparePlaybackSlot(first, span, seam);
  const boundaries = open === close ? [["start", open]] as const : [["start", open], ["end", close]] as const;
  for (const [side, boundary] of boundaries) {
    if (Math.abs(boundary) === Infinity) continue;
    const leg: number = legAt(boundary);
    const opening: number = seam(leg);
    if (
      !Number.isSafeInteger(leg - 1) ||
      !Number.isSafeInteger(leg + 1) ||
      seam(leg - 1) >= opening ||
      opening > boundary ||
      boundary >= seam(leg + 1)
    )
      errors.push(playbackRefusal(
        "loop",
        `parent.${side}`,
        boundary,
        "a parent boundary in a distinguishable projected leg",
        "Use a window whose projected legs are distinguishable.",
      ));
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const bind: ProjectedBinding<T> = preparePeriodicPlayback(
    from,
    to,
    rate,
    span,
    loop === "mirror",
    first,
    last,
    seam,
    legAt,
    project,
  );
  return {
    success: true,
    value: { pointSource, open, close, pointSide, bind },
  };
}
