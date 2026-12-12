import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanMountRider,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanArmReachAttitude } from "../../arm-joint-range/prepareHumanArmReachAttitude";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import {
  preparePlaceHumanHandSurface,
} from "../../hand-placement/preparePlaceHumanHandSurface";
import { prepareHumanMountRiderWrist } from "../mount-transfers/prepareHumanMountRiderWrist";
import type { IHumanRideHandsShown } from "./IHumanRideHandsShown";

/**
 * The angle a rein crosses the holding palm at (`HumanRideHands`): the turn of
 * the hold about its outward normal from fingers square across the line. A fist
 * closes on a rein at any crossing; the line runs diagonally through it, from
 * the little finger to between the thumb and index. Held square across a line
 * that runs forward with the palm down, the hand is sent past its forearm's
 * twist and wrist ranges, and every fit of the arm trades the hand's place
 * against that attitude its own way, so two laws holding the same rein show the
 * arm on two branches. The crossing is chosen once per plan. A hand that takes
 * the rein takes the reachable turn nearest the square
 * (`humanArmReachAttitude`). A hand already holding where the
 * plan begins keeps the turn it was held with: the twist about the normal, from
 * the square hold, of the rotation its arm's goal asked in the law before (the
 * displayed hand's where that law gave none), so the goal continues across the
 * cut.
 * Parameter body: The body.
 * Parameter side: The holding hand.
 * Parameter posture: The rider's posture where the hold begins, leant to the grips.
 * Parameter grip: The hold where it begins, its fingers' side chosen.
 * Parameter palm: The hand's palm frame the rein is met with.
 * Parameter shown: The pose and posture where the plan begins, for a hand already
 * holding; none for a hand that takes the rein.
 * Returns: The turn about the hold's outward normal, degrees.
 * When no turn about the normal brings the asked
 * attitude within the forearm's twist and wrist ranges at the hand's place
 * (`humanArmReachAttitude`).
 */
export function crossRideReinGrip(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  posture: IAutoMovieMotionHumanPosture,
  grip: IAutoMovieMotionHumanMountRider.IHoldGrip,
  palm: IAutoMovieMotionHumanHand.IFrame,
  filmTime: number,
  shown?: IHumanRideHandsShown,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const square: IAutoMovieQuaternion = prepareHumanMountRiderWrist(body)(
    posture,
    grip,
  ).rotation!;
  const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    grip.normal,
  );
  if (shown !== undefined) {
    // The hand's turn as the law before asked it, its arm's goal, so the hold continues that goal exactly; the displayed hand where it gave none.
    const asked: IAutoMovieQuaternion | undefined = (
      side === "left"
        ? shown.posture.limbs.leftArm
        : shown.posture.limbs.rightArm
    )?.rotation;
    const bone: AutoMovieHumanoidBone =
      side === "left" ? "leftHand" : "rightHand";
    const turned: IAutoMovieQuaternion =
      asked ??
      preparePoseBones(body, [bone])(shown.pose)[
        AutoMovieEngineBoneIndex[bone]
      ]!.worldRotation;
    const delta: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      turned,
      AutoMovieEngineQuaternion.inverse(square),
    );
    const twist: number =
      (2 *
        Math.atan2(
          delta.x * normal.x + delta.y * normal.y + delta.z * normal.z,
          delta.w,
        ) *
        180) /
      Math.PI;
    return { success: true, value: twist - 360 * Math.round(twist / 360) };
  }
  const skin: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    grip.point,
    grip.normal,
    grip.radius ?? 0,
  );
  const place: ReturnType<typeof preparePlaceHumanHandSurface> =
    preparePlaceHumanHandSurface(palm.point);
  const turned: ReturnType<ReturnType<typeof prepareHumanArmReachAttitude>> =
    prepareHumanArmReachAttitude({ body, side, name: "hands" })({
    posture,
    bend: AutoMovieMotionHumanBend.prepareHang(body, side, 0.2)(posture),
    requested: square,
    axis: normal,
    wrist: (rotation: IAutoMovieQuaternion): IAutoMovieVector3 =>
      place(skin, rotation).point,
  }, filmTime);
  return turned.success ? { ...turned, value: turned.value.turn } : turned;
}
