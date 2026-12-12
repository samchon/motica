import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalProp } from "../../physics/AutoMovieEnginePhysicalProp";

/** End a slide that holds its release frame. */
export function slideAtRest(
  start: number,
  at: () => IAutoMovieMotionFrameSample,
): IAutoMovieResult.ISuccess<AutoMovieEnginePhysicalProp.ISlidePlan, never> {
  return {
    success: true,
    value: {
      start,
      end: start,
      instants: [{ time: start, label: "rest" }],
      rest: start,
      at,
    },
  };
}
