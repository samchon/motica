import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionTarget,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { prepareHumanTrunkRegion } from "../trunk-pose/prepareHumanTrunkRegion";
import { isHumanTargetTrunk } from "../trunk-pose/isHumanTargetTrunk";

/**
 * Read the performer's trunk or head region on the posture, and a limb
 * region on the supplied bones.
 * Parameter context: The action's context.
 * Parameter target: The target.
 * Returns: The reader of the point and the outward normal at film seconds, on
 * the posture so far and the bones to read a region off the trunk on (the entry
 * pose's, or the posture's own), read only for such a region.
 */
export function prepareTouchRegionFrame(
  context: Pick<IAutoMovieMotionHumanActionContext, "body">,
  target: Extract<IAutoMovieMotionTarget, { kind: "self" }>,
): (
  t: number,
  posture: IAutoMovieMotionHumanPosture,
  bones: IAutoMovieResolvedBones,
) => Pick<IAutoMovieMotionHumanTarget.IPlace, "point" | "normal"> {
  const frame: IAutoMovieHumanoidSurfaces.IFrame =
    context.body.surfaces.regions[target.region];
  if (!isHumanTargetTrunk(frame.bone)) {
    const bone: number = AutoMovieEngineBoneIndex[frame.bone];
    const place: (
      bone: IAutoMovieResolvedBone,
    ) => IAutoMovieHumanoidSurfaces.IPlaceResult =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
        frame,
      );
    // The bones are read only here, so a region on the trunk never reads
    // them.
    return (
      _t: number,
      _posture: IAutoMovieMotionHumanPosture,
      bones: IAutoMovieResolvedBones,
    ): Pick<IAutoMovieMotionHumanTarget.IPlace, "point" | "normal"> => {
      const placed: IAutoMovieHumanoidSurfaces.IPlaceResult = place(
        bones[bone]!,
      );
      return { point: placed.point, normal: placed.normal };
    };
  }
  const surface: ReturnType<typeof prepareHumanTrunkRegion> =
    prepareHumanTrunkRegion({ body: context.body, region: target.region });
  return (_t: number, posture: IAutoMovieMotionHumanPosture): Pick<IAutoMovieMotionHumanTarget.IPlace, "point" | "normal"> =>
    surface(posture);
}
