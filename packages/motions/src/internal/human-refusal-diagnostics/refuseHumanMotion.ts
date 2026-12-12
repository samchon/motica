import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanMotionAbortProps } from "./IHumanMotionAbortProps";
import { toHumanMotionError } from "./toHumanMotionError";

/** Return a declined motion stage with its authored or measured finding. */
export function refuseHumanMotion(
  props: IHumanMotionAbortProps,
  filmTime?: number,
  point?: IAutoMovieVector3,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return { success: false, value: null, errors: [toHumanMotionError(props, filmTime, point)] };
}
