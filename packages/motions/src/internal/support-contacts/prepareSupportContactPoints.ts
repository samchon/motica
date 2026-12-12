import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import type { ISupportContactPoint } from "./ISupportContactPoint";
import type { ITargetPoint } from "./ITargetPoint";
import type { SupportContactForm } from "./SupportContactForm";
import { prepareSupportContactForm } from "./prepareSupportContactForm";

/**
 * Prepare the exact local contact datums and demanded frames for fixed
 * contacts/targets on one unchanged body. Each returned read observes its
 * actual current posture; no achieved point or pose is prepared here.
 * Parameter body: The unchanged body/surfaces/rig.
 * Parameter contacts: Fixed ordered contact/target pairs, including null floor
 * places.
 * Returns: A fresh-point reader of a posture, in the contacts' order.
 */
export function prepareSupportContactPoints(
  body: IAutoMovieMotionHumanBody,
  contacts: readonly ISupportContactPoint[],
): (posture: IAutoMovieMotionHumanPosture, displayed?: IAutoMoviePose) => IAutoMovieVector3[] {
  if (contacts.length === 0) return (): IAutoMovieVector3[] => [];
  const form: SupportContactForm = prepareSupportContactForm(body, false);
  const targets: readonly ITargetPoint[] = contacts.map(
    (item: ISupportContactPoint): ITargetPoint => {
      const target: IAutoMovieMotionHumanBodyFitTypes.ITarget = form(
        item.contact,
      )(item.at).target;
      return {
        bone: target.bone,
        index: AutoMovieEngineBoneIndex[target.bone],
        point: target.point ?? { x: 0, y: 0, z: 0 },
      };
    },
  );
  const requested: readonly AutoMovieHumanoidBone[] = targets.map(
    ({ bone }: ITargetPoint): AutoMovieHumanoidBone => bone,
  );
  const frames: IHumanPoseBones = preparePoseBones(body, requested);
  let resolve: ReturnType<typeof prepareResolveHumanPosture> | undefined;
  return (posture: IAutoMovieMotionHumanPosture, displayed?: IAutoMoviePose): IAutoMovieVector3[] => {
    const bones: IAutoMovieResolvedBones = frames(
      displayed ?? (resolve ??= prepareResolveHumanPosture(body, requested))(posture).pose,
    );
    return targets.map(({ index, point }: ITargetPoint): IAutoMovieVector3 => {
      const bone: IAutoMovieResolvedBone = bones[index]!;
      return AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, point),
      );
    });
  };
}
