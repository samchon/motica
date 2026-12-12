import type {
  AutoMovieClinicalAxis,
  AutoMovieSkinHelperBone,
  IAutoMovieAngleRange,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
  IAutoMovieViolationAppendRotationSink,
} from "@automovie/interface";

/**
 * Prepare the admission of a pose's helper articulation against the
 * skeleton's helpers: each helper declared and articulated once, each angle
 * finite and inside its constraint (a closed axis null or zero), each slide
 * finite and inside the helper's slide range (none without one), and each
 * scale finite and above zero.
 *
 * @param skeleton The skeleton declaring the helpers.
 * @returns The check of one pose's helpers, reporting to `collector`.
 */
export function prepareValidateHelperPoses(
  skeleton: Pick<IAutoMovieSkeleton, "helpers">,
): (
  helpers: readonly IAutoMovieHelperPose[],
  path: string,
  collector: IAutoMovieViolationAppendRotationSink,
) => void {
  const declared: Map<AutoMovieSkinHelperBone, IAutoMovieHelperBone> = new Map(
    (skeleton.helpers ?? []).map(
      (helper: IAutoMovieHelperBone): [
        AutoMovieSkinHelperBone,
        IAutoMovieHelperBone,
      ] => [helper.bone, helper],
    ),
  );
  return (
    helpers: readonly IAutoMovieHelperPose[],
    path: string,
    collector: IAutoMovieViolationAppendRotationSink,
  ): void => {
    const seen: Set<AutoMovieSkinHelperBone> = new Set();
    helpers.forEach((pose: IAutoMovieHelperPose, i: number): void => {
      const at: string = `${path}[${i}]`;
      const helper: IAutoMovieHelperBone | undefined = declared.get(pose.bone);
      if (helper === undefined) {
        collector.push(
          "type",
          `${at}.bone`,
          `helper "${pose.bone}" is not declared in the target skeleton's helpers`,
          pose.bone,
        );
        return;
      }
      if (seen.has(pose.bone))
        collector.push(
          "type",
          `${at}.bone`,
          `helper "${pose.bone}" is articulated more than once in this pose`,
          pose.bone,
        );
      seen.add(pose.bone);
      for (const axis of AXES)
        checkAngle(pose, axis, helper.constraint[axis], at, collector);
      const scale: IAutoMovieVector3 | null | undefined = pose.scale;
      if (scale !== undefined && scale !== null)
        for (const key of ["x", "y", "z"] as const)
          if (!(Number.isFinite(scale[key]) && scale[key] > 0))
            collector.push(
              "type",
              `${at}.scale.${key}`,
              `helper "${pose.bone}" scale ${key} must be finite and above zero, but was ${scale[key]}`,
              scale[key],
            );
      const slide = pose.translation;
      if (slide === undefined || slide === null) return;
      for (const key of ["x", "y", "z"] as const) {
        const value: number = slide[key];
        if (!Number.isFinite(value)) {
          collector.push(
            "type",
            `${at}.translation.${key}`,
            `helper "${pose.bone}" slide ${key} must be finite metres, but was ${value}`,
            value,
          );
          continue;
        }
        const min: number = helper.slide?.min[key] ?? 0;
        const max: number = helper.slide?.max[key] ?? 0;
        if (value < min || value > max)
          collector.push(
            "rom",
            `${at}.translation.${key}`,
            helper.slide === undefined || helper.slide === null
              ? `helper "${pose.bone}" does not slide; its translation must be null or zero, but ${key} was ${value}`
              : `helper "${pose.bone}" slide ${key} must be within [${min}, ${max}] m, but was ${value}`,
            value,
            value < min ? min - value : value - max,
          );
      }
    });
  };
}

const AXES: readonly AutoMovieClinicalAxis[] = ["flexion", "abduction", "twist"];

function checkAngle(
  pose: IAutoMovieHelperPose,
  axis: AutoMovieClinicalAxis,
  range: IAutoMovieAngleRange | null,
  at: string,
  collector: IAutoMovieViolationAppendRotationSink,
): void {
  const angle: number | null = pose[axis];
  if (angle === null) return;
  if (!Number.isFinite(angle)) {
    collector.push(
      "type",
      `${at}.${axis}`,
      `helper "${pose.bone}" ${axis} must be finite degrees or null, but was ${angle}`,
      angle,
    );
    return;
  }
  if (range === null) {
    if (angle !== 0)
      collector.push(
        "rom",
        `${at}.${axis}`,
        `helper "${pose.bone}" does not move in ${axis}; this axis must be null or 0, but was ${angle}`,
        angle,
        Math.abs(angle),
      );
    return;
  }
  if (angle < range.min || angle > range.max)
    collector.push(
      "rom",
      `${at}.${axis}`,
      `helper "${pose.bone}" ${axis} must be within [${range.min}, ${range.max}]°, but was ${angle}`,
      angle,
      angle < range.min ? range.min - angle : angle - range.max,
    );
}
