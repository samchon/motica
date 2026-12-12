import type {
  AutoMovieClinicalAxis,
  AutoMovieHumanoidBone,
  IAutoMovieAngleRange,
  IAutoMovieBone,
  IAutoMovieSkeleton,
} from "@automovie/interface";

/**
 * Read a clinical endpoint in degrees from the rig being drawn.
 *
 * @param skeleton The capture subject's prepared skeleton.
 * @throws When a requested bone or its clinical range is missing.
 */
export function prepareHumanCaptureLimit(
  skeleton: Pick<IAutoMovieSkeleton, "bones">,
): (
  bone: AutoMovieHumanoidBone,
  axis: AutoMovieClinicalAxis,
  end: "min" | "max",
) => number {
  const byName: Map<AutoMovieHumanoidBone, IAutoMovieBone> = new Map();
  for (const bone of skeleton.bones) byName.set(bone.bone, bone);
  return (
    bone: AutoMovieHumanoidBone,
    axis: AutoMovieClinicalAxis,
    end: "min" | "max",
  ): number => {
    const range: IAutoMovieAngleRange | null | undefined =
      byName.get(bone)?.constraint?.[axis];
    if (range === null || range === undefined)
      throw new Error(`The skeleton bounds no ${axis} of ${bone}.`);
    return range[end];
  };
}
