import type {
  IAutoMovieHelperDriverPose,
  IAutoMovieHelperPose,
  IAutoMovieVector3,
  IAutoMovieViolationAppendRotationSink,
} from "@automovie/interface";

import { CLINICAL_AXES } from "../kinematics/joint-axes/CLINICAL_AXES";

/**
 * Admit one driver example's helper articulations: each of a declared helper,
 * at most one per helper, with finite angles or null, finite slides and
 * finite positive scales.
 *
 * @param pose The example.
 * @param path Diagnostic path of `pose`.
 * @param helpers The skeleton's helper names.
 * @param collector Receives the violations.
 */
export function validateHelperDriverExample(
  pose: IAutoMovieHelperDriverPose,
  path: string,
  helpers: ReadonlySet<string>,
  collector: IAutoMovieViolationAppendRotationSink,
): void {
  const named: Set<string> = new Set();
  pose.helpers.forEach((helper: IAutoMovieHelperPose, j: number): void => {
    const hp: string = `${path}.helpers[${j}]`;
    if (!helpers.has(helper.bone))
      collector.push(
        "type",
        `${hp}.bone`,
        `driver example helper "${helper.bone}" is not declared in the skeleton's helpers`,
        helper.bone,
      );
    else if (named.has(helper.bone))
      collector.push(
        "type",
        `${hp}.bone`,
        `driver example articulates helper "${helper.bone}" more than once`,
        helper.bone,
      );
    named.add(helper.bone);
    for (const axis of CLINICAL_AXES) {
      const angle: number | null = helper[axis];
      if (angle !== null && !Number.isFinite(angle))
        collector.push(
          "range",
          `${hp}.${axis}`,
          "driver example helper angle must be finite degrees or null",
          angle,
        );
    }
    const slide: IAutoMovieVector3 | null | undefined = helper.translation;
    if (slide !== undefined && slide !== null)
      for (const key of ["x", "y", "z"] as const)
        if (!Number.isFinite(slide[key]))
          collector.push(
            "range",
            `${hp}.translation.${key}`,
            "driver example helper slide must be finite metres",
            slide[key],
          );
    const scale: IAutoMovieVector3 | null | undefined = helper.scale;
    if (scale !== undefined && scale !== null)
      for (const key of ["x", "y", "z"] as const)
        if (!(Number.isFinite(scale[key]) && scale[key] > 0))
          collector.push(
            "range",
            `${hp}.scale.${key}`,
            "driver example helper scale must be finite and above zero",
            scale[key],
          );
  });
}
