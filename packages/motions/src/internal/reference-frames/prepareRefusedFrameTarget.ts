import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import type { EntityStage } from "./EntityStage";
import type { IEntityReader } from "./IEntityReader";
import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import { ORIGIN } from "./ORIGIN";

/** Bind the rejected node's shape so each read can report its film second. */
export function prepareRefusedFrameTarget(
  performer: string,
  failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
): EntityStage {
  const reader: IEntityReader = {
    shape: { type: "world", transform: ORIGIN },
    at: (film: number): ReturnType<IEntityReader["at"]> =>
      locateHumanFrameFailure(failure, performer, film),
  };
  return (): IEntityReader => reader;
}
