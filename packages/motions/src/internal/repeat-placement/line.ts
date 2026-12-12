import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { humanStrokeFramed } from "./humanStrokeFramed";
import { humanStrokeSideOf } from "./humanStrokeSideOf";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * A held tool's grip-to-face line at a second, a unit vector in the stroke
 * goal's frame: from the holding hand's grip socket to the effector.
 */
export function line(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffector,
  goal: IAutoMovieMotionFrameTarget,
  t: number,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  if (effector.type !== "held")
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "stroke.along",
      value: "line",
      reason: "only a held tool has a grip-to-face line to slide along",
      fix: "give the slide's direction as a vector in the goal's frame",
    }, context.offset + t);
  const side: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector, t);
  if (!side.success) return side;
  const target: ReturnType<typeof humanStrokeFramed> = humanStrokeFramed(context, effector, t);
  if (!target.success) return withContactWarnings(target, side);
  const grip: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "site", site: side.value === "left" ? "gripLeft" : "gripRight" },
    })(t);
  const face: typeof grip = AutoMovieMotionHumanFrame.prepareAt(context, { target: target.value })(t);
  const frame: typeof grip = AutoMovieMotionHumanFrame.prepareAt(context, { target: goal })(t);
  if (!grip.success || !face.success || !frame.success)
    return withContactWarnings<ReturnType<typeof line>>({
      success: false,
      value: null,
      errors: [
        ...(grip.success ? [] : grip.errors),
        ...(face.success ? [] : face.errors),
        ...(frame.success ? [] : frame.errors),
      ],
    }, side, target, grip, face, frame);
  return withContactWarnings({
    ...frame,
    value: AutoMovieEngineVector3.normalize(AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(frame.value.rotation),
      AutoMovieEngineVector3.subtract(face.value.position, grip.value.position),
    )),
  }, side, target, grip, face);
}
