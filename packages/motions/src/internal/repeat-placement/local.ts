import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { ILocal } from "./ILocal";
import { humanStrokeFramed } from "./humanStrokeFramed";
import { humanStrokeSideOf } from "./humanStrokeSideOf";

/**
 * An effector's frame in its hand bone's frame, as the body shows them as the
 * stroke opens: rigid on the hand, so a limb goal's end joint carries it.
 */
export function local(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffector,
  t: number,
  bound?: AutoMovieHumanSide,
): IAutoMovieResult<ILocal, IAutoMovieMotionError, null> {
  const side: ReturnType<typeof humanStrokeSideOf> = bound === undefined
    ? humanStrokeSideOf(context, effector, t)
    : { success: true, value: bound };
  if (!side.success) return side;
  const target: ReturnType<typeof humanStrokeFramed> = humanStrokeFramed(context, effector, t);
  if (!target.success) return withContactWarnings(target, side);
  const relative: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> =
    AutoMovieMotionHumanFrame.prepareRelative(context, {
      target: target.value,
      in: { type: "link", link: side.value === "left" ? "leftHand" : "rightHand" },
    })(t);
  return withContactWarnings(relative, side, target);
}
