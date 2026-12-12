import type { IAutoMovieMotionError, IAutoMovieMotionHumanSegment, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanGroupContact as refuse } from "./refuseHumanGroupContact";

export function requireHumanGroupSpan(
  axis: string,
  person: IAutoMovieMotionHumanSegment.IPerson,
  from: number,
  to: number,
): IAutoMovieResult<IAutoMovieMotionHumanSegment, IAutoMovieMotionError, null> {
  const segment = person.entered?.(from);
  if (
    segment === undefined ||
    segment !== person.entered?.(to) ||
    person.ready !== undefined ||
    segment.entryTime > from ||
    to > segment.end ||
    segment.transition !== undefined ||
    segment.anchors !== undefined ||
    segment.stops.length !== 0 ||
    person.holds.length !== 0 ||
    person.layers.length !== 0 ||
    person.overlays.length !== 0 ||
    segment.motion.limits.length !== 0 ||
    segment.motion.physical === true ||
    segment.composed.motion.inputs.length !== 0 ||
    segment.composed.motion.tracks.some((track) =>
      track.start > from || track.end <= to ||
      track.weight !== undefined || track.mask !== undefined || track.source !== undefined ||
      (track.type === "root"
        ? track.input !== undefined || track.blend === "add"
        : track.type !== "joint" || track.blend !== "replace" || track.transition === true),
    )
  )
    return refuse(
      axis,
      person.performer.subject,
      "the contact window needs one placed span with direct root and joint writers",
    );
  return { success: true, value: segment };
}
