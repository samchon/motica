import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieSkeletonPoseResolution,
} from "@automovie/interface";

import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import type { IHumanLimbBeneath } from "../reach-placement/IHumanLimbBeneath";
import { prepareHumanLimbBeneath } from "../reach-placement/prepareHumanLimbBeneath";
import { goal } from "./goal";

/** Preserve authored feet or recover the bearing goals of an observed posture. */
export function preparePlantedHumanStance(
  context: IAutoMovieMotionHumanActionContext,
): (posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieMotionHumanPosture {
  const body: IAutoMovieMotionHumanBody = context.body;
  const leftPlanted: boolean = context.entry.feet.left.planted;
  const rightPlanted: boolean = context.entry.feet.right.planted;
  const leftBeneath: (t: number) => IHumanLimbBeneath | undefined =
    prepareHumanLimbBeneath(context, "leftLeg");
  const rightBeneath: (t: number) => IHumanLimbBeneath | undefined =
    prepareHumanLimbBeneath(context, "rightLeg");
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const entry: IAutoMovieMotionHumanPosture["limbs"] =
    (context.beneath?.length ?? 0) === 0 ? context.entry.posture.limbs : {};
  return (posture: IAutoMovieMotionHumanPosture, t: number): IAutoMovieMotionHumanPosture => {
    // A direct-joint assembly omits the world-space anchors of a planted leg.
    // Keep the authored anchor while the root moves over it.
    const leftAnchor: IAutoMovieHumanLimbGoal | undefined =
      posture.limbs.leftLeg ?? (leftPlanted ? entry.leftLeg : undefined);
    const rightAnchor: IAutoMovieHumanLimbGoal | undefined =
      posture.limbs.rightLeg ?? (rightPlanted ? entry.rightLeg : undefined);
    if (leftAnchor?.planted && rightAnchor?.planted)
      return { ...posture, limbs: { leftLeg: leftAnchor, rightLeg: rightAnchor } };
    const bones: IAutoMovieSkeletonPoseResolution.IReading =
      body.poseResolution.read(assemble(posture).pose);
    const left: boolean = leftPlanted || leftBeneath(t) !== undefined;
    const leftLeg: IAutoMovieHumanLimbGoal | undefined = leftAnchor?.planted ? leftAnchor : left
      ? goal(
          bones.bone(bones.index("leftFoot")),
          bones.bone(bones.index("leftLowerLeg")),
        )
      : undefined;
    const right: boolean = rightPlanted || rightBeneath(t) !== undefined;
    const rightLeg: IAutoMovieHumanLimbGoal | undefined = rightAnchor?.planted ? rightAnchor : right
      ? goal(
          bones.bone(bones.index("rightFoot")),
          bones.bone(bones.index("rightLowerLeg")),
        )
      : undefined;
    return {
      ...posture,
      limbs: {
        ...(leftLeg === undefined ? {} : { leftLeg }),
        ...(rightLeg === undefined ? {} : { rightLeg }),
      },
    };
  };
}
