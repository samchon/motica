import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieResult,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareRefitHumanPosture } from "../../body-kinematics/prepareRefitHumanPosture";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/**
 * Observe the palm for one synchronous candidate search. A leg with a world
 * goal is fitted before the arms in the ordinary solve, so every candidate
 * can start from that exact placed stance when no other limb couples it.
 */
export function prepareHumanAidWalkGripPalm(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (
  posture: IAutoMovieMotionHumanPosture,
  arm: IAutoMovieHumanLimbGoal,
) => IAutoMovieResult<IAutoMovieResolvedBone, IAutoMovieMotionError, null> {
  const hand: "leftHand" | "rightHand" =
    side === "left" ? "leftHand" : "rightHand";
  const place: IHumanPoseBones = preparePoseBones(body, [hand]);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const refit: ReturnType<typeof prepareRefitHumanPosture> =
    prepareRefitHumanPosture(body);
  const goalOf = (
    arm: IAutoMovieHumanLimbGoal,
  ): IAutoMovieMotionHumanPosture["limbs"] =>
    side === "left" ? { leftArm: arm } : { rightArm: arm };
  return (
    posture: IAutoMovieMotionHumanPosture,
    arm: IAutoMovieHumanLimbGoal,
  ): IAutoMovieResult<IAutoMovieResolvedBone, IAutoMovieMotionError, null> => {
    const limbs: IAutoMovieMotionHumanPosture["limbs"] = posture.limbs;
    if (
      posture.rotation === undefined &&
      posture.digits === undefined &&
      limbs.leftArm === undefined &&
      limbs.rightArm === undefined &&
      limbs.leftLeg?.on === undefined &&
      limbs.rightLeg?.on === undefined
    ) {
      const stance: IAutoMovieMotionHumanResolveHumanPosture.ISeeded = resolve(posture);
      if (stance.admission?.success === false) return stance.admission;
      const fit: ReturnType<typeof refit.result> = withContactWarnings(
        refit.result(stance.pose, goalOf(arm), {}), stance.admission,
      );
      if (!fit.success) return { ...fit, value: null };
      return { ...fit, value: place(fit.value.pose)[AutoMovieEngineBoneIndex[hand]]! };
    }
    const fit: IAutoMovieMotionHumanResolveHumanPosture.ISeeded = resolve({
      ...posture,
      limbs: { ...limbs, ...goalOf(arm) },
    });
    if (fit.admission?.success === false) return fit.admission;
    return {
      ...fit.admission,
      success: true,
      value: place(fit.pose)[AutoMovieEngineBoneIndex[hand]]!,
    };
  };
}
