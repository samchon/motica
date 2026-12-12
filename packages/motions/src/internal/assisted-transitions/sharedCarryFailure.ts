import type { IAutoMovieMotionError, IAutoMovieMotionHumanSharedCarry, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Return the shared carry's actual role or episode finding. */
export function sharedCarryFailure(
  episode: IAutoMovieMotionHumanSharedCarry.IPreparedEpisode,
  reason: string,
  filmTime: number,
  point: IAutoMovieVector3,
  role?: IAutoMovieMotionHumanSharedCarry.IPreparedRole,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    ...(role === undefined ? {} : { performer: role.subject, act: role.anchor }),
    kind: "parameter",
    axis: `sharedCarry.${episode.prop}`,
    value: episode.prop,
    reason,
    fix: "prepare the same rigid episode and place its declared material roles",
  }, filmTime, point);
}
