import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";

/** Read a binding or edge once at its observation time, preserving site findings. */
export function readBoardSite(
  context: IAutoMovieMotionHumanActionContext,
  board: IAutoMovieMotionHumanPropReader,
  site: string,
  time: number,
): IAutoMovieResult<IAutoMovieRigidTransform | undefined, IAutoMovieMotionError, IAutoMovieRigidTransform | null> {
  if (board.prepareSiteResult !== undefined)
    return board.prepareSiteResult(site)(context.offset + time);
  return readHumanValidation(context, (): IAutoMovieRigidTransform | undefined =>
    board.prepareSite?.(site)(context.offset + time), time);
}
