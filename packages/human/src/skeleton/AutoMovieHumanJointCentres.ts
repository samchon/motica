import type {
  IAutoMovieHumanBodyCalibration,
} from "@automovie/interface";

import { humanJointCentresDerive } from "../internal/joint/joint-centres/humanJointCentresDerive";

/**
 * The stickman skeleton of a generated body: the bind skeleton the body was
 * lofted on, read from its calibration, with each segment's skin girth.
 *
 * The joints are placed before the limbs' skin by `AutoMovieHumanSkeletonLaw`;
 * this reader only measures the finished skin around them. The rules are listed
 * in `docs/anatomy/joint-range.md`.
 */
export namespace AutoMovieHumanJointCentres {
  /**
   * Every joint of the stickman skeleton.
   *
   * @param calibration Body calibration carrying its bind skeleton and skin.
   * @returns Joints in parent-before-child order, root first.
   */
  export function derive(
    calibration: IAutoMovieHumanBodyCalibration,
  ): ReturnType<typeof humanJointCentresDerive> {
    return humanJointCentresDerive(calibration);
  }
}
