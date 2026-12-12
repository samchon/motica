import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";


/** Read a binding or edge once at its observation time, preserving site findings. */
export function readBoardSite(
  context: IAutoMovieMotionHumanActionContext,
  board: IAutoMovieMotionHumanPropReader,
  site: string,
  time: number,
): IAutoMovieResult<IAutoMovieRigidTransform | undefined, IAutoMovieMotionError, IAutoMovieRigidTransform | null> {
  return board.prepareSite?.(site)(context.offset + time) ?? { success: true, value: undefined };
}
