import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanContactWindowPropSupport,
  IAutoMovieMotionHumanEntryState,
} from "@automovie/interface";

import type { ITreeClimbDeparture } from "./ITreeClimbDeparture";
import { enteredBranchRefusal } from "./enteredBranchRefusal";

/** Read both plants on the common branch of the requested tree. */
export function enteredBranch(
  context: IAutoMovieMotionHumanActionContext,
  tree: string,
): IAutoMovieResult<ITreeClimbDeparture, IAutoMovieMotionError, null> {
  function plant(
    part: "leftFoot" | "rightFoot",
  ): IAutoMovieMotionHumanContactWindowPropSupport | undefined {
    const support: IAutoMovieMotionHumanContactWindow.ISupport | undefined =
      context.entry.supports.find(
        (contact: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
          contact.part === part && contact.kind === "plant",
      )?.support;
    return support?.kind === "prop" && support.subject === tree
      ? support
      : undefined;
  }
  const leftFoot: IAutoMovieMotionHumanContactWindowPropSupport | undefined =
    plant("leftFoot");
  const rightFoot: IAutoMovieMotionHumanContactWindowPropSupport | undefined =
    plant("rightFoot");
  const site: string | undefined = leftFoot?.affordance ?? leftFoot?.point;
  if (
    leftFoot !== undefined &&
    rightFoot !== undefined &&
    site !== undefined &&
    site === (rightFoot.affordance ?? rightFoot.point)
  )
    return { success: true, value: { site, leftFoot, rightFoot } };
  return enteredBranchRefusal(context.offset);
}
