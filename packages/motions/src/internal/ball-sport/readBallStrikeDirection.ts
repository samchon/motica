import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionTarget,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Read the ball and its aim at contact, using the entry heading for an unaimed strike. */
export function readBallStrikeDirection(
  context: IAutoMovieMotionHumanActionContext,
  centre: IAutoMovieMotionFrameTarget,
  target: IAutoMovieMotionTarget | undefined,
  t: number,
  radius: number,
  strike: "kick" | "header" | "return",
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const ball: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: centre })(t);
  if (!ball.success) return ball;
  if (target === undefined) {
    const root: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "root" } })(0);
    if (!root.success) return withContactWarnings(root, ball);
    const heading: number = (AutoMovieMotionHumanFrame.heading(root.value.rotation) * Math.PI) / 180;
    return withContactWarnings({
      ...root,
      value: { x: Math.sin(heading), y: 0, z: Math.cos(heading) },
    }, ball);
  }
  const frame: ReturnType<typeof AutoMovieMotionHumanFrame.of> =
    AutoMovieMotionHumanFrame.of(context, { target, facing: "entry" });
  if (!frame.success) return withContactWarnings(frame, ball);
  const aim: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: frame.value })(t);
  if (!aim.success) return withContactWarnings(aim, ball, frame);
  const level: IAutoMovieVector3 = {
    x: aim.value.position.x - ball.value.position.x,
    y: 0,
    z: aim.value.position.z - ball.value.position.z,
  };
  if (AutoMovieEngineVector3.length(level) < radius)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "target",
      value: target,
      reason: `the target stands over the ball, so the ${strike} has no direction`,
      fix: `aim the ${strike} at a point away from the ball`,
    }, context.offset + t, ball.value.position), ball, frame, aim);
  return withContactWarnings({ ...aim, value: AutoMovieEngineVector3.normalize(level) }, ball, frame);
}
