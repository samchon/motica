import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitExpectedHumanBase } from "./expectHumanBase";

/** Admit a standing entry or an airborne entry that may land. */
export function admitStandingEntry(
  context: IAutoMovieMotionHumanActionContext,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  return context.entry.base.kind === "airborne"
    ? { success: true, value: undefined }
    : admitExpectedHumanBase(context, "standing");
}
