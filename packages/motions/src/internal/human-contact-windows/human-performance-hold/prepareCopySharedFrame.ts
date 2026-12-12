import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanSharedCarry,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { sharedCarryFailure } from "../../assisted-transitions/sharedCarryFailure";

/** A fresh reader result cannot change the stored settled frame. */
export function prepareCopySharedFrame(
  episode: IAutoMovieMotionHumanSharedCarry.IPreparedEpisode,
): (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  return (t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> => {
    const { position, rotation }: IAutoMovieRigidTransform = episode.frame(t);
    if (
      Math.abs(Math.hypot(rotation.x, rotation.y, rotation.z, rotation.w) - 1) >
      1e-8
    )
      return sharedCarryFailure(episode, "supply a unit rotation", t, { ...position });
    return { success: true, value: { position: { ...position }, rotation: { ...rotation } } };
  };
}
