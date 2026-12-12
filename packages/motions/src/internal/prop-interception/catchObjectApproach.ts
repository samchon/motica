import {
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCatchObject,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanThrowObjectLaunch,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPreparedBall } from "../ballStrike/human-ball/IPreparedBall";
import { prepareHumanFrameLocal } from "../reference-frames/prepareHumanFrameLocal";
import { CATCH_APPROACH_REACH } from "./CATCH_APPROACH_REACH";
import { CATCH_TOSS_HEIGHT } from "./CATCH_TOSS_HEIGHT";
import type { ICatchObjectInterception } from "./ICatchObjectInterception";
import { prepareCentre } from "./catch-object-approach/prepareCentre";
import { meetFlight } from "./meetFlight";
import { tossFlight } from "./tossFlight";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Find where and when the hands meet the partner's launch.
 *
 * The flight follows the ball centre. For a self-toss the catch meets its
 * descent at chest height. For other throws it meets the first point in arm's reach.
 */
export function catchObjectApproach(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCatchObject.IParams>,
  frame: IAutoMovieMotionHumanFrame,
  arm: number,
  ball: IPreparedBall,
  placed: IAutoMovieMotionHumanPlacedAction,
): IAutoMovieResult<ICatchObjectInterception, IAutoMovieMotionError, null> {
  const read: IAutoMovieMotionHumanThrowObjectLaunch.ILaunch | undefined =
    placed.motion.launch;
  if (read === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: "partner",
      value: context.params.partner,
      feasible: {
        kind: "alternatives",
        values: ["the anchor of a throwObject action"],
      },
      reason: `${context.params.partner} is a ${placed.name}, not a throw`,
      fix: "give the throw an anchor and name that anchor in from",
    }, context.offset);
  const launch: IAutoMovieMotionHumanThrowObjectLaunch.ILaunch = read;
  const ahead: number =
    prepareHumanFrameLocal(frame)(launch.point).z -
    CATCH_APPROACH_REACH * arm;
  const closing: number = -prepareHumanFrameLocal({
    origin: { x: 0, y: 0, z: 0 },
    yaw: frame.yaw,
  })(launch.velocity).z;
  const leaving: number = placed.offset + launch.time;
  const released: number = leaving - context.offset;
  const self: boolean = placed.subject === context.subject;
  const timed: ReturnType<typeof tossFlight> = self
    ? tossFlight(context.params.partner, launch.velocity.y,
        launch.point.y - CATCH_TOSS_HEIGHT * context.body.measure.stature)
    : meetFlight(context.params.partner, ahead, closing);
  if (!timed.success) return {
    ...timed,
    errors: timed.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => ({
      ...error, location: { ...error.location, filmTime: leaving, point: launch.point },
    })),
  };
  const flight: number = timed.value;

  // The launch flies the prop's origin; the catch meets the ball's centre,
  // which stands off the origin for a ball not modelled about its centre:
  // that offset as the ball leaves the hand, carried along the path.
  const shown: ReturnType<typeof ball.read> = ball.read(leaving);
  if (!shown.success) return withContactWarnings(shown, timed);
  const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    shown.value.centre,
    shown.value.position,
  );
  const before: ReturnType<typeof prepareCentre> = prepareCentre(launch, released, offset);
  return withContactWarnings({ ...shown, value: {
    contact: released + flight,
    speed: {
      ...launch.velocity,
      y: launch.velocity.y - AutoMovieEngineGravity.STANDARD * flight,
    },
    before,
  } }, timed);
}
