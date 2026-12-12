import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanTouchEffectorLocal } from "./prepareHumanTouchEffectorLocal";

/**
 * Where an effector is on a displayed pose, world metres.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Parameter effector: The effector.
 * Returns: The reader of the point on a pose's resolved bones.
 */
export function prepareHumanTouchEffectorPoint(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  effector: IAutoMovieMotionHumanTouchEffector.IEffector,
): (
  bones: readonly (
    | Pick<IAutoMovieResolvedBone, "worldPosition" | "worldRotation">
    | undefined
  )[],
) => IAutoMovieVector3 {
  const index: number =
    side === "left"
      ? AutoMovieEngineBoneIndex.leftHand
      : AutoMovieEngineBoneIndex.rightHand;
  const { point }: IAutoMovieMotionHumanTouchEffector.ILocalResult =
    prepareHumanTouchEffectorLocal(body, side)(effector).value;
  return (
    bones: readonly (
      | Pick<IAutoMovieResolvedBone, "worldPosition" | "worldRotation">
      | undefined
    )[],
  ): IAutoMovieVector3 => {
    const hand = bones[index]!;
    return AutoMovieEngineVector3.add(
      hand.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(hand.worldRotation, point),
    );
  };
}
