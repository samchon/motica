import {
  AutoMovieEngineBoneIndex,
  AutoMovieEnginePhysics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanBall } from "../ball-play/IHumanBall";
import type {
  IHumanDigitColliderPlacement,
} from "./IHumanDigitColliderPlacement";

/**
 * The body's colliders near a hand, in the world: every shape but its own
 * hand's and forearm's whose bounding sphere lies within a hand's length of the
 * hand.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Returns: The reader of nearby shape distances from the posed bones and the
 * corresponding tagged collider placement.
 */
export function prepareReadHumanDigitNearBody(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (
  bones: IAutoMovieResolvedBones,
  placed: readonly IHumanDigitColliderPlacement[],
) => AutoMovieEnginePhysics.SegmentDistance[] {
  const wrist: number = AutoMovieEngineBoneIndex[`${side}Hand`];
  const measure: number = body.measure.hand;
  return (
    bones: IAutoMovieResolvedBones,
    placed: readonly IHumanDigitColliderPlacement[],
  ): AutoMovieEnginePhysics.SegmentDistance[] => {
    const hand: IAutoMovieVector3 = bones[wrist]!.worldPosition;
    const near: AutoMovieEnginePhysics.SegmentDistance[] = [];
    for (const { pose, prepared } of placed) {
      if (!prepared[side]) continue;
      for (const { sphere, distance } of prepared.shapes) {
        const ball: IHumanBall = sphere(pose);
        if (
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(ball.centre, hand),
          ) < ball.radius + measure
        )
          near.push(distance(pose));
      }
    }
    return near;
  };
}
