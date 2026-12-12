import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBindingLimb,
  IAutoMovieHumanBindingPlane,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanCrotchBinding,
} from "@automovie/interface";

import { HUMAN_CROTCH_BINDING_CROTCH } from "../internal/anatomical-support/crotch-binding/HUMAN_CROTCH_BINDING_CROTCH";
import { HUMAN_CROTCH_BINDING_CROTCH_RAMP } from "../internal/anatomical-support/crotch-binding/HUMAN_CROTCH_BINDING_CROTCH_RAMP";
import { humanCrotchBindingHeight } from "../internal/anatomical-support/crotch-binding/humanCrotchBindingHeight";
import { humanCrotchBindingPlace } from "../internal/anatomical-support/crotch-binding/humanCrotchBindingPlace";
import { humanCrotchBindingRelease } from "../internal/anatomical-support/crotch-binding/humanCrotchBindingRelease";
import { humanCrotchBindingStart } from "../internal/anatomical-support/crotch-binding/humanCrotchBindingStart";

/**
 * The crotch region: where the legs part below the pelvis, and the inner thigh
 * below it.
 *
 * Above the crotch the two sides are one skin, which the midline holds
 * (the groin binding). Below it the legs are apart, so the
 * midline's fall is released from the crotch down on the hip's ramp, and the
 * release ends before the knee's ramp begins: a release reaching above the
 * crotch left leg weight on the midline, and one reaching the knee would leave
 * the inner knee on the pelvis.
 */
export namespace AutoMovieHumanCrotchBinding {
  /**
   * Where a thigh has left the crotch, in skin depths at the hip below the hip
   * (convention).
   */
  export const CROTCH = HUMAN_CROTCH_BINDING_CROTCH;

  /** Least half of that release, in skin depths at the hip (convention). */
  export const CROTCH_RAMP = HUMAN_CROTCH_BINDING_CROTCH_RAMP;

  /**
   * The crotch's height: the trunk's lowest skin on the midline.
   *
   * @param calibration The body.
   * @param scale Metres per calibration millimetre.
   * @returns Height in metres, or infinity for a trunk without a midline.
   */
  export function height(
    calibration: IAutoMovieHumanBodyCalibration,
    scale: number,
  ): ReturnType<typeof humanCrotchBindingHeight> {
    return humanCrotchBindingHeight(calibration, scale);
  }

  /**
   * A thigh's release before it is placed: a plane `CROTCH` depths down the
   * thigh.
   *
   * @param hip The hip's centre, metres.
   * @param along The thigh's unit direction.
   * @param reach The skin depth the hip's cut is sized by, metres.
   * @returns The release's plane at its least half.
   */
  export function start(
    hip: AutoMovieVector3Tuple,
    along: AutoMovieVector3Tuple,
    reach: number,
  ): IAutoMovieHumanBindingPlane {
    return humanCrotchBindingStart(hip, along, reach);
  }

  /**
   * Place a thigh limb's release below the crotch, from its hip's ramp and its
   * knee's.
   *
   * @param limb The upper leg limb; its `clear` plane is moved and widened.
   * @param crotch The crotch's height, metres; infinity places nothing.
   * @param ramp The hip ramp's half, metres, or undefined when it has none.
   */
  export function place(
    limb: IAutoMovieHumanBindingLimb,
    crotch: number,
    ramp: number | undefined,
  ): void {
    return humanCrotchBindingPlace(limb, crotch, ramp);
  }

  /**
   * Place a leg's release below the crotch.
   *
   * @param hip The hip's centre, metres.
   * @param along The thigh's unit direction.
   * @param crotch The crotch's height, metres.
   * @param length The thigh's length, metres.
   * @param knee The knee ramp's half, metres.
   * @param ramp The hip ramp's half, metres.
   * @param least The release's least half, metres.
   * @returns The release.
   */
  export function release(
    hip: AutoMovieVector3Tuple,
    along: AutoMovieVector3Tuple,
    crotch: number,
    length: number,
    knee: number,
    ramp: number,
    least: number,
  ): IAutoMovieHumanCrotchBinding.IRelease {
    return humanCrotchBindingRelease(
      hip,
      along,
      crotch,
      length,
      knee,
      ramp,
      least,
    );
  }
}
