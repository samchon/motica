import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanCollidersDistance } from "../collider-distance/prepareHumanCollidersDistance";
import { prepareBone as humanHandPrepareBone } from "../hand-placement/human-hand/prepareBone";
import { listResolvedBones } from "../prop-interception/listResolvedBones";
import { prepareHumanTouchEffectorLocal } from "./prepareHumanTouchEffectorLocal";

/**
 * How far a skin surface stands inside its own hand's colliders, metres: the
 * stand-off that lays the skin, not the bone axis, on a region. A tool's tip
 * stands outside the hand and takes none.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Returns: The reader of an effector's metres, not negative.
 * The action admits the effector's hand shape before fitting its arm.
 */
export function prepareHumanTouchEffectorPad(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (effector: IAutoMovieMotionHumanTouchEffector.IEffector) => number {
  const localOf: ReturnType<typeof prepareHumanTouchEffectorLocal> =
    prepareHumanTouchEffectorLocal(body, side);
  const hand: number =
    side === "left"
      ? AutoMovieEngineBoneIndex.leftHand
      : AutoMovieEngineBoneIndex.rightHand;
  const boneOf: ReturnType<typeof humanHandPrepareBone> =
    humanHandPrepareBone(side);
  const distanceOf: ReturnType<typeof prepareHumanCollidersDistance> =
    prepareHumanCollidersDistance(body);
  return (effector: IAutoMovieMotionHumanTouchEffector.IEffector): number => {
    if (effector.tool !== undefined) return 0;
    const own: AutoMovieHumanoidBone = boneOf(effector.surface);
    const rest: IAutoMovieVector3 | undefined =
      body.rest[AutoMovieEngineBoneIndex[own]];

    // A rig without the bone, or a profile with no collider on it, has no
    // skin there to stand off.
    if (
      rest === undefined ||
      !body.profile.segments.some(
        (
          segment: IAutoMovieMotionHumanBody["profile"]["segments"][number],
        ): boolean => segment.bone === own && (segment.shapes?.length ?? 0) !== 0,
      )
    )
      return 0;
    const bones: IAutoMovieResolvedBones = listResolvedBones([
      {
        bone: own,
        worldPosition: rest,
        worldRotation: AutoMovieEngineQuaternion.identity(),
      } as IAutoMovieResolvedBone,
    ]);
    const at: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      body.rest[hand]!,
      localOf(effector).value.point,
    );
    return Math.max(0, -distanceOf(bones)(at).distance);
  };
}
