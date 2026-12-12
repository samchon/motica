import { withContactWarnings } from "../../../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCollapse,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanFrame,
} from "../../../../authoring/AutoMovieMotionHumanFrame";

/**
 * The side a sideways fall goes to: away from the blow, to the left with no
 * blow or one from straight ahead.
 */
export function away(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCollapse.IParams>,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> {
  if (context.params.target === undefined) return { success: true, value: "left" };
  const target: ReturnType<typeof AutoMovieMotionHumanFrame.of> =
    AutoMovieMotionHumanFrame.of(context, { target: context.params.target });
  if (!target.success) return target;
  const across: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> =
    AutoMovieMotionHumanFrame.prepareRelative(context, {
      target: target.value, in: { type: "root" },
    })(0);
  if (!across.success) return withContactWarnings(across, target);
  const value: AutoMovieHumanSide = across.value.position.x > 0 ? "right" : "left";
  return withContactWarnings({ success: true, value }, target, across);
}
