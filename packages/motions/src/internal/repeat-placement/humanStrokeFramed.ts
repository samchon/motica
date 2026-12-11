import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { humanStrokeSideOf } from "./humanStrokeSideOf";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * An effector's frame target: a held prop's site as an offset on the held
 * prop, a hand surface's socket.
 */
export function humanStrokeFramed(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffector,
  time: number = 0,
): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
  if (effector.type === "held") {
    if (effector.site === undefined)
      return { success: true, value: { type: "held", prop: effector.prop } };
    const prop: IAutoMovieMotionHumanPropReader["prop"] = context.prop(
      effector.prop,
    ).prop;
    const name: string = effector.site;
    if (
      prop.points[name] === undefined &&
      prop.affordances?.some(
        (a: IAutoMovieAffordance): boolean => a.id === name,
      ) !== true
    )
      return refuseHumanMotion({
        performer: context.subject,
        kind: "affordance",
        axis: "effector.site",
        value: name,
        reason: `${effector.prop} has no site ${name} to stroke with`,
        fix: "name a site the prop declares",
      }, context.offset + time);
    // The site and the prop's own frame where the prop is as the act starts,
    // read through the frame reader that resolves points and affordances
    // alike.
    const relative: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> =
      AutoMovieMotionHumanFrame.prepareRelative(context, {
        target: { type: "site", entity: effector.prop, site: name },
        in: { type: "root", entity: effector.prop },
      })(0);
    if (!relative.success) return relative;
    return { ...relative, value: {
      type: "offset",
      of: { type: "held", prop: effector.prop },
      transform: relative.value,
    } };
  }
  const side: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector, time);
  if (!side.success) return side;
  const Side: "Left" | "Right" = side.value === "left" ? "Left" : "Right";
  if (effector.type === "foot")
    return { ...side, value: { type: "site", site: `${effector.point ?? "sole"}${Side}` } };
  return { ...side, value: { type: "site", site: `palm${Side}` } };
}
