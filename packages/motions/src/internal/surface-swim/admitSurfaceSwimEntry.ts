import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";

/** Admit the immersed base and both free hands needed for a stroke. */
export function admitSurfaceSwimEntry(
  context: IAutoMovieMotionHumanActionContext,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  for (const entry of [
    admitHumanEntryBase(context, ["immersed"]),
    admitHumanEntryFreeHand(context, { side: "left", axis: "leftHand" }),
    admitHumanEntryFreeHand(context, { side: "right", axis: "rightHand" }),
  ]) if (!entry.success) errors.push(...entry.errors);
  return errors.length === 0
    ? { success: true, value: undefined }
    : { success: false, value: null, errors };
}
