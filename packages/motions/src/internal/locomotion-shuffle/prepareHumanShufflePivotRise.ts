import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanFootOffsetBody } from "../foot-support/IHumanFootOffsetBody";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import type { IHumanShuffle } from "./IHumanShuffle";

/**
 * How far a shuffle's pivot foot lifts its heel about its ball, degrees, by
 * step and the share of the step: the foot rises onto its ball over the first
 * half of the first step, bears on the ball alone through the turn, and comes
 * down over the second half of the last step, each on a minimum-jerk curve
 * (Flash and Hogan 1985). The heel rises from the first instant the foot
 * turns and is down only where the turn is at rest, so the ball, not a heel
 * sweeping the floor, is what bears while the stance turns about it. At the
 * top the heel stands the step's clearance (`IHumanShuffle.clearance`) over
 * the ball's level: the arcsine of the clearance over the heel's distance from
 * the ball.
 * Parameter body: The body.
 * Parameter shuffle: The steps, with the count and the clearance.
 * Parameter side: The pivot foot.
 * Returns: The rise by step index and share of the step, degrees, 0 to the
 * top.
 */
export function prepareHumanShufflePivotRise(
  body: IHumanFootOffsetBody,
  shuffle: Pick<IHumanShuffle, "count" | "clearance">,
  side: AutoMovieHumanSide,
): (index: number, ratio: number) => number {
  const heel: IAutoMovieVector3 = prepareHumanFootOffset(body, side, "heel")();
  const ball: IAutoMovieVector3 = prepareHumanFootOffset(body, side, "ball")();
  const reach: number = AutoMovieEngineVector3.distance(heel, ball);
  const top: number =
    reach > 0
      ? (Math.asin(Math.min(1, shuffle.clearance / reach)) * 180) / Math.PI
      : 0;
  const share: (u: number) => number =
    AutoMovieEngineMotionSampling.prepareMinimumJerk().share;
  const last: number = shuffle.count - 1;
  return (index: number, ratio: number): number =>
    top *
    Math.min(
      index === 0 ? share(Math.min(1, 2 * ratio)) : 1,
      index === last ? share(Math.min(1, 2 * (1 - ratio))) : 1,
    );
}
