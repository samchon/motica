import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieMotionHumanRepeatTrace,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { humanStrokeFramed } from "./humanStrokeFramed";
import { humanStrokeNeeded } from "./humanStrokeNeeded";
import { humanStrokeSideOf } from "./humanStrokeSideOf";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The one-way distance a stroke's effector travels, metres.
 */
export function excursion(
  context: IAutoMovieMotionHumanActionContext,
  stroke: Exclude<
    IAutoMovieMotionHumanRepeat.IStroke,
    IAutoMovieMotionHumanRepeatTrace
  >,
  effector: IAutoMovieMotionHumanRepeat.ILength["effector"],
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  function at(target: IAutoMovieMotionFrameTarget): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    const placed: ReturnType<ReturnType<ReturnType<typeof prepareHumanFrame>>["at"]> =
      prepareHumanFrame(context, target)().at(0);
    return placed.success ? { ...placed, value: placed.value.position } : placed;
  }
  switch (stroke.type) {
    case "between": {
      const from: ReturnType<typeof at> = at(stroke.from.target);
      if (!from.success) return from;
      const to: ReturnType<typeof at> = at(stroke.to.target);
      if (!to.success) return withContactWarnings(to, from);
      return withContactWarnings({ ...to, value: AutoMovieEngineVector3.distance(from.value, to.value) }, from);
    }
    case "slide":
      return { success: true, value: stroke.travel };
    case "pivot": {
      const needed: ReturnType<typeof humanStrokeNeeded> = humanStrokeNeeded(effector === undefined ? {} : { effector }, stroke, context);
      if (!needed.success) return needed;
      const side: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, needed.value);
      if (!side.success) return withContactWarnings(side, needed);
      const target: ReturnType<typeof humanStrokeFramed> = humanStrokeFramed(context, needed.value);
      if (!target.success) return withContactWarnings(target, needed, side);
      const point: ReturnType<typeof at> = at(target.value);
      if (!point.success) return withContactWarnings(point, needed, side, target);
      const joint: ReturnType<typeof at> = at({
        type: "link",
        link:
          side.value === "left"
            ? stroke.about === "wrist"
              ? "leftHand"
              : "leftLowerArm"
            : stroke.about === "wrist"
              ? "rightHand"
              : "rightLowerArm",
      });
      if (!joint.success) return withContactWarnings(joint, needed, side, target, point);
      return withContactWarnings({
        ...joint,
        value: ((Math.abs(stroke.angle) * Math.PI) / 180) *
          AutoMovieEngineVector3.distance(point.value, joint.value),
      }, needed, side, target, point);
    }
    case "meeting":
      return { success: true, value: Math.abs(stroke.amplitude) };
    case "twist":
    case "aim":
    case "joint":
      return refuseHumanMotion({
        performer: context.subject,
        kind: "parameter",
        axis: "stroke",
        value: stroke.type,
        reason: `a ${stroke.type} stroke turns without travelling a distance to pace`,
        fix: "give the window's seconds outright",
      }, context.offset);
  }
}
