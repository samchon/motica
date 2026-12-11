import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import type { IHumanMaterialContactSite } from "../geometry/IHumanMaterialContactSite";
import { prepareHumanMaterialContactBody } from "../geometry/prepareHumanMaterialContactBody";

/**
 * Bind the shaped face and the body's collider demand before posing them.
 */
export function prepareHumanMaterialContactPosture(
  body: IAutoMovieMotionHumanBody,
  site: IHumanMaterialContactSite,
  names: readonly AutoMovieHumanoidBone[] = body.colliders.bones,
  contact: ReturnType<IHumanMaterialContactSite["prepareContact"]> = site.prepareContact(),
): IAutoMovieResult<
  (posture: IAutoMovieMotionHumanPosture, frame: IAutoMovieRigidTransform) =>
    IAutoMovieMotionHumanContactWindow.IMaterial | undefined,
  IAutoMovieMotionError,
  null
> {
  const material: ReturnType<typeof prepareHumanMaterialContactBody> =
    prepareHumanMaterialContactBody(body, names, contact);
  if (!material.success) return material;
  const bones: IHumanPoseBones = preparePoseBones(body, names);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(body);
  return {
    ...material,
    value: (
      posture: IAutoMovieMotionHumanPosture,
      frame: IAutoMovieRigidTransform,
    ): IAutoMovieMotionHumanContactWindow.IMaterial | undefined =>
      material.value(bones(resolve(posture).pose), frame),
  };
}
