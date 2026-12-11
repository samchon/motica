import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieResult,
} from "@automovie/interface";
import { isHumanMissing } from "./refuseHumanMissing";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Bind a cast member, deferring the film second for readers with no clock yet. */
export function readHumanPerformerBinding(
  context: Pick<IAutoMovieMotionHumanActionContext, "performer"> &
    Partial<Pick<IAutoMovieMotionHumanActionContext, "offset">>,
  partner: string,
  time: number = 0,
): IAutoMovieResult<IAutoMovieMotionHumanPerformerReader, IAutoMovieMotionError, null> {
  try {
    return { success: true, value: context.performer(partner) };
  } catch (error: unknown) {
    if (!isHumanMissing(error, "performer", partner)) throw error;
    const filmTime: number | undefined = context.offset === undefined ? undefined : context.offset + time;
    const diagnostic: IAutoMovieMotionError =
      toHumanMotionError(error, error.location?.filmTime ?? filmTime, error.location?.point);
    return { success: false, value: null, errors: [{
      ...diagnostic,
      location: { subject: partner, ...diagnostic.location, ...error.location },
    }] };
  }
}
