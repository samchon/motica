import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieVector3,
} from "@automovie/interface";

import { blocked as prepareHumanHandTurningButtonBlocked } from "./blocked";

/**
 * Conservative advancement from FCL ae86ecde, `tbv_motion_bound_visitor-inl.h`
 * and `conservative_advancement_func_matrix-inl.h` (BSD-3-Clause). Translation
 * along each axis and angular travel times radius bound every box vertex.
 * A span must keep the box wholly off the placket plane or fully inside the
 * aperture's projection whenever it can touch the plane.
 */
export function certifyOpening(
  id: string,
  width: number,
  height: number,
  direction: "close" | "open",
  travel: IAutoMovieVector3,
  read: (share: number) => IAutoMoviePhysicalShapeBounds.IResult,
  filmTime?: number,
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  const first: IAutoMoviePhysicalShapeBounds.IResult = read(0);
  const last: IAutoMoviePhysicalShapeBounds.IResult = read(1);
  const [back, front] = direction === "close" ? [first, last] : [last, first];
  if (back.max.z > 0 || front.min.z < 0)
    return prepareHumanHandTurningButtonBlocked(id, "the turning box must start and finish wholly on opposite sides of the placket", filmTime);
  const film: number = AutoMovieEngineFilmTolerance.RIGID;
  const speed: number = Math.max(travel.x, travel.y, travel.z);
  let bounds: IAutoMoviePhysicalShapeBounds.IResult = first;
  for (let start: number = 0; start < 1;) {
    const { min, max }: IAutoMoviePhysicalShapeBounds.IResult = bounds;
    const axial: number = Math.max(min.z, -max.z);
    const across: number = Math.min(width / 2 + min.x, width / 2 - max.x) + film;
    const along: number = Math.min(min.y, height - max.y) + film;
    if (axial <= 0 && (across < 0 || along < 0))
      return prepareHumanHandTurningButtonBlocked(id, "the turning box exceeds the aperture's permitted intrusion", filmTime);
    let end: number = 1;
    for (;;) {
      const span: number = end - start;
      if (axial > travel.z * span || (across >= travel.x * span && along >= travel.y * span)) break;
      end = start + span / 2;
      if (end === start || speed * (end - start) <= AutoMovieEngineFilmTolerance.REFINEMENT)
        return prepareHumanHandTurningButtonBlocked(id, "continuous clearance of the turning box cannot be established at the aperture", filmTime);
    }
    start = end;
    if (start < 1) bounds = read(start);
  }
  return { success: true, value: null };
}
