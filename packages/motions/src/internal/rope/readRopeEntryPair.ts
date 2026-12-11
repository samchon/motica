import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";

/** Locate both sides of a rope entry before assigning a leading hand or support. */
export function readRopeEntryPair(
  context: IAutoMovieMotionHumanActionContext,
  part: "Hand" | "Toes" | "UpperArm",
): IAutoMovieResult<Record<AutoMovieHumanSide, IAutoMovieVector3>, IAutoMovieMotionError, null> {
  function entered(side: AutoMovieHumanSide): ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> {
    return AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "link", link: `${side}${part}` },
    })(0);
  }
  const left: ReturnType<typeof entered> = entered("left");
  const right: ReturnType<typeof entered> = entered("right");
  const warnings: IAutoMovieMotionError[] = [...(left.warnings ?? []), ...(right.warnings ?? [])];
  if (!left.success || !right.success) return {
    success: false,
    value: null,
    errors: [...(left.success ? [] : left.errors), ...(right.success ? [] : right.errors)],
    warnings,
  };
  return { success: true, value: { left: left.value.position, right: right.value.position }, warnings };
}
