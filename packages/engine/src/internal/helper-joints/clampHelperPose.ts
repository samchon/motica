import type {
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieVector3,
} from "@automovie/interface";

import { clampHelperAngle } from "./clampHelperAngle";
import { clampHelperSlide } from "./clampHelperSlide";

/**
 * Clamp a helper's pose to the helper's constraint and slide range, axis by
 * axis.
 *
 * An angle axis the constraint closes (`null`) holds the helper at zero, and a
 * helper without a slide range does not slide; a null angle stays null, the
 * neutral zero. A scale has no range and is carried as it is.
 *
 * @param helper The declared helper, with its constraint and slide range.
 * @param pose The helper's pose.
 * @returns `pose` itself when it lies in range, else a clamped copy.
 */
export function clampHelperPose(
  helper: Pick<IAutoMovieHelperBone, "constraint" | "slide">,
  pose: IAutoMovieHelperPose,
): IAutoMovieHelperPose {
  const flexion: number | null = clampHelperAngle(
    pose.flexion,
    helper.constraint.flexion,
  );
  const abduction: number | null = clampHelperAngle(
    pose.abduction,
    helper.constraint.abduction,
  );
  const twist: number | null = clampHelperAngle(
    pose.twist,
    helper.constraint.twist,
  );
  const translation: IAutoMovieVector3 | null | undefined = clampHelperSlide(
    pose.translation,
    helper.slide ?? null,
  );
  return flexion === pose.flexion &&
    abduction === pose.abduction &&
    twist === pose.twist &&
    translation === pose.translation
    ? pose
    : {
        bone: pose.bone,
        flexion,
        abduction,
        twist,
        ...(translation === undefined ? {} : { translation }),
        ...(pose.scale === undefined ? {} : { scale: pose.scale }),
      };
}
