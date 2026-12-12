import type {
  IAutoMovieCombinePhysicalMassProperties,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePosedSegmentBone } from "../center-of-mass/preparePosedSegmentBone";
import { prepareResolveCenterOfMassPoint } from "../center-of-mass/prepareResolveCenterOfMassPoint";
import { multiply } from "../rotation/quaternion";
import { BONE_INDEX } from "../skeleton-bones/BONE_INDEX";
import type { MomentumPart } from "./MomentumPart";

/*
 * Prepare to pose one admitted model segment for both the parts-only and combined
 * reductions. Each centre is fresh; the unchanged model's inertia is shared as
 * before, and no bone map survives in the returned part.
 */
export function prepareMomentumPart(
  segment: IAutoMovieResolveCenterOfMass.ISegment,
): MomentumPart {
  const posed: (bones: IAutoMovieResolvedBones) => IAutoMovieResolvedBone =
    preparePosedSegmentBone(segment, BONE_INDEX[segment.bone]);
  const point: (bone: IAutoMovieResolvedBone) => IAutoMovieVector3 =
    prepareResolveCenterOfMassPoint(segment);
  return (
    bones: IAutoMovieResolvedBones,
  ): IAutoMovieCombinePhysicalMassProperties.IPart => {
    const bone: IAutoMovieResolvedBone = posed(bones);
    return {
      mass: segment.mass,
      centerOfMass: point(bone),
      inertia: segment.inertia,
      inertiaRotation: multiply(bone.worldRotation, segment.axes),
    };
  };
}
