import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import { createHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";


/**
 * A region's world point on resolved bones.
 * Parameter body: The body.
 * Parameter name: The region.
 * Returns: The reader of the point, world metres, on the body's resolved bones.
 * A `parameter` refusal on `carry` when the rig lacks
 * the region's bone.
 */
export function prepareHumanCarriedCouplingPoseRegion(
  body: IAutoMovieMotionHumanBody,
  name: AutoMovieHumanoidRegion,
): (bones: IAutoMovieResolvedBones) => IAutoMovieVector3 {
  const frame: IAutoMovieMotionHumanBody["surfaces"]["regions"][AutoMovieHumanoidRegion] =
    body.surfaces.regions[name];
  const index: number = AutoMovieEngineBoneIndex[frame.bone];
  const place =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      frame,
    );
  return (bones: IAutoMovieResolvedBones): IAutoMovieVector3 => {
    const bone: IAutoMovieResolvedBone | undefined = bones[index];
    if (bone === undefined)
      throw createHumanMotionAbort({
        structural: true,
        kind: "parameter",
        axis: "carry",
        value: name,
        reason: `the rig has no bone ${frame.bone} for the region ${name}`,
        fix: "carry on a body of the canonical humanoid rig",
      });
    return place(bone);
  };
}
